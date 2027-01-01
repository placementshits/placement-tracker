import type { Application } from "@/features/applications/models";
import { canAutoImportPlacementEmail, placementEmailApplication, type PlacementEmail } from "@/features/placement-inbox/placement-email";
import { postgresPool } from "./postgres-workspace";
import { workspaceApplicationLimit, workspaceApplicationSchema } from "./workspace-schema";

export async function queueInboxSync(accountId: string) {
  await postgresPool().query(`
    INSERT INTO public.placement_students (account_id, inbox_next_scan_at) VALUES ($1, now())
    ON CONFLICT (account_id) DO UPDATE SET inbox_next_scan_at = now()
    WHERE placement_students.inbox_next_scan_at IS NULL
  `, [accountId]);
}

export async function claimDueInboxes(limit: number) {
  const result = await postgresPool().query<{ accountId: string; lease: string }>(`
    WITH due AS (
      SELECT account_id FROM public.placement_students
      WHERE inbox_next_scan_at <= now()
      ORDER BY inbox_next_scan_at, account_id
      LIMIT $1 FOR UPDATE SKIP LOCKED
    )
    UPDATE public.placement_students AS student
    SET inbox_next_scan_at = now() + interval '5 minutes'
    FROM due WHERE student.account_id = due.account_id
    RETURNING student.account_id AS "accountId", student.inbox_next_scan_at::text AS lease
  `, [limit]);
  return result.rows;
}

export async function finishInboxSync(accountId: string, lease: string, connected: boolean, retry: boolean) {
  await postgresPool().query(`
    UPDATE public.placement_students
    SET inbox_next_scan_at = CASE WHEN $3 THEN now() + interval '15 minutes'
                                  WHEN $4 THEN now() + interval '4 hours'
                                  ELSE NULL END
    WHERE account_id = $1 AND inbox_next_scan_at = $2::timestamptz
  `, [accountId, lease, retry, connected]);
}

export async function readInboxReviews(accountId: string) {
  const { rows } = await postgresPool().query<{ review: PlacementEmail }>(`
    SELECT review FROM public.placement_inbox_notices
    WHERE account_id = $1 AND review IS NOT NULL
    ORDER BY received_at DESC, notice_id
  `, [accountId]);
  return rows.map(({ review }) => review);
}

export async function importInboxNotices(accountId: string, notices: PlacementEmail[]) {
  const added: Application[] = [];
  if (!notices.length) return added;
  const client = await postgresPool().connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO public.placement_students (account_id) VALUES ($1) ON CONFLICT DO NOTHING", [accountId]);
    await client.query(`
      INSERT INTO public.placement_workspaces (account_id, revision, profile)
      VALUES ($1, 1, '{}') ON CONFLICT DO NOTHING
    `, [accountId]);
    // Share the workspace lock with dashboard saves so their revision check catches new imports.
    await client.query("SELECT revision FROM public.placement_workspaces WHERE account_id = $1 FOR UPDATE", [accountId]);
    const { rows } = await client.query<{ count: number; position: number }>(`
      SELECT count(*)::int AS count, COALESCE(max(position), 0) AS position
      FROM public.placement_applications WHERE account_id = $1
    `, [accountId]);
    let { count, position } = rows[0];
    const importedAt = new Date().toISOString();

    for (const notice of notices) {
      const application = workspaceApplicationSchema.safeParse(placementEmailApplication(notice, importedAt));
      const autoImport = count < workspaceApplicationLimit && application.success && canAutoImportPlacementEmail(notice);
      const recorded = await client.query(`
        INSERT INTO public.placement_inbox_notices (account_id, notice_id, review)
        VALUES ($1, $2, $3) ON CONFLICT (account_id, notice_id) DO NOTHING
      `, [accountId, notice.id, autoImport ? null : JSON.stringify(notice)]);
      if (!recorded.rowCount || !autoImport || !application.success) continue;

      const result = await client.query(`
        INSERT INTO public.placement_applications (account_id, application_id, position, application)
        VALUES ($1, $2, $3, $4) ON CONFLICT (account_id, application_id) DO NOTHING
      `, [accountId, notice.id, ++position, JSON.stringify(application.data)]);
      if (result.rowCount) {
        count++;
        added.push(application.data);
      }
    }
    if (added.length) await client.query(`
      UPDATE public.placement_workspaces SET revision = revision + 1 WHERE account_id = $1
    `, [accountId]);
    await client.query("COMMIT");
    return added;
  } catch (error) {
    try { await client.query("ROLLBACK"); }
    catch { discard = true; }
    throw error;
  } finally {
    client.release(discard);
  }
}
