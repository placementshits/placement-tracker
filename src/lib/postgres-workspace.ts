import { Pool } from "pg";
import type { WorkspaceSnapshot } from "./workspace-storage";
import { postgresConfig } from "./postgres-config.mjs";

let workspacePool: Pool | undefined;
let inboxSchemaPresent = false;

export function postgresPool() {
  if (workspacePool) return workspacePool;
  const config = postgresConfig();
  if (!config) throw new Error("PostgreSQL is not configured.");

  workspacePool = new Pool({ ...config, max: 5, connectionTimeoutMillis: 4000, idleTimeoutMillis: 10000 });
  workspacePool.on("error", () => {
    // An idle connection can fail when the local server stops. The next request reconnects.
  });
  return workspacePool;
}

export async function inboxStorageReady() {
  if (inboxSchemaPresent) return true;
  if (!postgresConfig()) return false;
  const { rows } = await postgresPool().query<{ available: boolean }>(
    "SELECT to_regclass('public.placement_inbox_notices') IS NOT NULL AS available",
  );
  inboxSchemaPresent = rows[0].available;
  return inboxSchemaPresent;
}

const upsertStudent = `
  INSERT INTO public.placement_students (account_id)
  SELECT $1 WHERE NOT EXISTS (
    SELECT 1 FROM public.placement_students
    WHERE account_id = $1 AND last_seen_at >= now() - interval '15 minutes'
  )
  ON CONFLICT (account_id) DO UPDATE SET last_seen_at = now()
  WHERE placement_students.last_seen_at < now() - interval '15 minutes'
`;

export async function readPostgresActivity(accountId: string) {
  const result = await postgresPool().query(`
    SELECT event.application_id AS "applicationId", app.company, event.event_type AS type,
           event.previous_status AS "previousStatus", event.status, event.occurred_at AS "occurredAt"
    FROM public.placement_application_events AS event
    JOIN public.placement_applications AS app USING (account_id, application_id)
    WHERE event.account_id = $1
    ORDER BY event.occurred_at DESC, event.event_id DESC
    LIMIT 4
  `, [accountId]);
  return result.rows;
}

export async function readPostgresWorkspace(accountId: string): Promise<WorkspaceSnapshot & { inboxReviewCount: number }> {
  await postgresPool().query(upsertStudent, [accountId]);
  const reviewCount = await inboxStorageReady() ? `(
    SELECT count(*)::int FROM public.placement_inbox_notices
    WHERE account_id = workspace.account_id AND review IS NOT NULL
  )` : "0";
  const result = await postgresPool().query<WorkspaceSnapshot & { inboxReviewCount: number }>(`
    SELECT revision, profile, COALESCE((
      SELECT jsonb_agg(application ORDER BY position)
      FROM public.placement_applications
      WHERE account_id = workspace.account_id
    ), '[]'::jsonb) AS applications, ${reviewCount} AS "inboxReviewCount"
    FROM public.placement_workspaces AS workspace
    WHERE account_id = $1
  `, [accountId]);

  return result.rows[0] ?? { revision: 0, applications: [], profile: {}, inboxReviewCount: 0 };
}

export async function writePostgresWorkspace(accountId: string, workspace: WorkspaceSnapshot) {
  const trackInboxNotices = await inboxStorageReady();
  const client = await postgresPool().connect();
  let discardConnection = false;
  try {
    await client.query("BEGIN");
    await client.query(upsertStudent, [accountId]);
    const profile = JSON.stringify(workspace.profile);
    const revision = workspace.revision;
    const saved = revision === 0
      ? await client.query(`
          INSERT INTO public.placement_workspaces (account_id, revision, profile)
          VALUES ($1, 1, $2) ON CONFLICT (account_id) DO NOTHING
        `, [accountId, profile])
      : await client.query(`
          UPDATE public.placement_workspaces
          SET revision = revision + 1, profile = $2
          WHERE account_id = $1 AND revision = $3
        `, [accountId, profile, revision]);

    if (!saved.rowCount) {
      await client.query("ROLLBACK");
      return false;
    }

    await client.query(`
      INSERT INTO public.placement_applications (account_id, application_id, position, application)
      SELECT $1, entry ->> 'id', ordinal, entry
      FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS items(entry, ordinal)
      ON CONFLICT (account_id, application_id) DO UPDATE
      SET position = EXCLUDED.position, application = EXCLUDED.application, updated_at = now()
      WHERE (placement_applications.position, placement_applications.application)
        IS DISTINCT FROM (EXCLUDED.position, EXCLUDED.application)
    `, [accountId, JSON.stringify(workspace.applications)]);
    await client.query(`
      DELETE FROM public.placement_applications
      WHERE account_id = $1 AND NOT (application_id = ANY($2::text[]))
    `, [accountId, workspace.applications.map(({ id }) => id)]);
    if (trackInboxNotices) await client.query(`
      INSERT INTO public.placement_inbox_notices (account_id, notice_id)
      SELECT $1, id FROM unnest($2::text[]) AS marks(id) WHERE id ~ '^mail:[0-9a-f]{64}$'
      ON CONFLICT (account_id, notice_id) DO UPDATE SET review = NULL
      WHERE placement_inbox_notices.review IS NOT NULL
    `, [accountId, workspace.applications.map(({ id }) => id)]);
    await client.query("COMMIT");
    return true;
  } catch (error) {
    // Remove the connection from the pool if its transaction can't be rolled back.
    try { await client.query("ROLLBACK"); }
    catch { discardConnection = true; }
    throw error;
  } finally {
    client.release(discardConnection);
  }
}
