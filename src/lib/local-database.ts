import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { z } from "zod";
import { workspaceSchema } from "@/lib/workspace-schema";

let connection: DatabaseSync | undefined;

export function localDatabase() {
  if (connection) return connection;
  const path = resolve(process.env.CAMPUS_DB_FILE || ".data/campustrack.sqlite");
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const database = new DatabaseSync(path);
  try {
    database.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS clerk_workspaces (
        account_id TEXT PRIMARY KEY,
        revision INTEGER NOT NULL CHECK (revision > 0),
        applications TEXT NOT NULL CHECK (json_valid(applications) AND json_type(applications) = 'array'),
        profile TEXT NOT NULL CHECK (json_valid(profile) AND json_type(profile) = 'object')
      ) STRICT;
    `);
    database.exec("BEGIN IMMEDIATE");
    try {
      const legacy = database.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'local_workspaces'").get();
      if (legacy) {
        // Preserve every earlier workspace under its original ID in a separate namespace.
        database.exec(`INSERT OR IGNORE INTO clerk_workspaces (account_id, revision, applications, profile)
          SELECT 'legacy:' || account_id, revision, applications, profile FROM local_workspaces`);
      }
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  } catch (error) {
    database.close();
    throw error;
  }
  connection = database;
  return database;
}

export function readLocalWorkspace(accountId: string) {
  const row = localDatabase().prepare("SELECT revision, applications, profile FROM clerk_workspaces WHERE account_id = ?")
    .get(accountId) as { revision: number; applications: string; profile: string } | undefined;
  return row ? { ...row, applications: JSON.parse(row.applications), profile: JSON.parse(row.profile) }
    : { revision: 0, applications: [], profile: {} };
}

export function writeLocalWorkspace(accountId: string, workspace: z.infer<typeof workspaceSchema>) {
  const database = localDatabase();
  const { revision, applications, profile } = workspace;
  const values = [JSON.stringify(applications), JSON.stringify(profile)];
  const write = revision === 0
    ? database.prepare(`INSERT INTO clerk_workspaces (account_id, revision, applications, profile)
        VALUES (?, 1, ?, ?) ON CONFLICT(account_id) DO NOTHING`).run(accountId, ...values)
    : database.prepare(`UPDATE clerk_workspaces SET revision = revision + 1, applications = ?, profile = ?
        WHERE account_id = ? AND revision = ?`).run(...values, accountId, revision);
  return Number(write.changes) === 1;
}

export function legacyDemoToImport(accountId: string) {
  const database = localDatabase();
  if (!database.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'local_accounts'").get()) return null;
  const rows = database.prepare(`SELECT account.email, workspace.applications
    FROM local_accounts AS account JOIN clerk_workspaces AS workspace ON workspace.account_id = 'legacy:' || account.id
    WHERE account.email GLOB 'campustrack-demo-????????@example.com'`).all();
  for (const { email, applications } of rows) {
    if (typeof email !== "string" || !/^campustrack-demo-[a-f0-9]{8}@example\.com$/.test(email) || typeof applications !== "string") continue;
    const legacy = workspaceSchema.shape.applications.safeParse(JSON.parse(applications));
    if (!legacy.success) continue;
    const sample = legacy.data.find(({ company, role }) => company === "Orchard Labs (Demo)" && role === "Software Engineering Intern");
    if (!sample || readLocalWorkspace(accountId).applications.some(({ id }: { id: string }) => id === sample.id)) continue;
    return sample;
  }
  return null;
}
