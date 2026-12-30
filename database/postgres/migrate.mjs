import { readdir, readFile } from "node:fs/promises";
import { Client } from "pg";
import { postgresConfig } from "../../src/lib/postgres-config.mjs";

async function migrate() {
  const config = postgresConfig(process.env.PLACEMENTGO_POSTGRES_ADMIN_URL ?? process.env.PLACEMENTGO_POSTGRES_URL);
  if (!config) throw new Error("Configure the PostgreSQL connection in the environment.");

  const directory = new URL("./", import.meta.url);
  const migrations = (await readdir(directory)).filter(name => /^\d{3}_.+\.sql$/.test(name)).sort();
  const client = new Client({ ...config, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [1818856400]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.placement_schema_migrations (
        version text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    const { rows } = await client.query("SELECT version FROM public.placement_schema_migrations");
    const applied = new Set(rows.map(row => row.version));
    for (const filename of migrations) {
      if (applied.has(filename)) continue;
      await client.query(await readFile(new URL(filename, directory), "utf8"));
      await client.query("INSERT INTO public.placement_schema_migrations (version) VALUES ($1)", [filename]);
      console.log("Applied " + filename);
    }
    await client.query("COMMIT");
    console.log("PlacementGo PostgreSQL schema is current.");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

migrate().catch(error => {
  console.error("PostgreSQL migration failed.", error.code ?? error.message);
  process.exitCode = 1;
});
