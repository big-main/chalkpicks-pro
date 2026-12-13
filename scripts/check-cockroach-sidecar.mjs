import { Pool } from "pg";

const requiredTables = [
  "chalkpicks_sidecar_heartbeats",
  "chalkpicks_sidecar_job_leases",
  "chalkpicks_provider_quota_events",
];

if (process.env.CHALKPICKS_COCKROACH_TELEMETRY_ENABLED !== "true") {
  console.error(
    "CockroachDB telemetry is disabled. Set CHALKPICKS_COCKROACH_TELEMETRY_ENABLED=true for the staging check."
  );
  process.exit(2);
}

const connectionString = process.env.COCKROACHDB_URL;
if (!connectionString) {
  console.error("COCKROACHDB_URL is not set; refusing to run the staging check.");
  process.exit(2);
}

const pool = new Pool({
  connectionString,
  max: 1,
  connectionTimeoutMillis: 2_000,
  idleTimeoutMillis: 5_000,
  application_name: "chalkpicks-sidecar-staging-check",
  ssl: { rejectUnauthorized: true },
});

try {
  const identity = await pool.query(
    "SELECT current_database() AS database_name, current_user AS database_user"
  );
  const tableRows = await pool.query(
    `SELECT table_name
       FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ($1, $2, $3)
      ORDER BY table_name
      LIMIT 3`,
    requiredTables
  );
  const counts = {};
  for (const table of requiredTables) {
    const result = await pool.query(
      `SELECT count(*)::INT8 AS row_count FROM public.${table} LIMIT 1`
    );
    counts[table] = Number(result.rows[0]?.row_count ?? 0);
  }

  const presentTables = tableRows.rows.map(row => row.table_name);
  const missingTables = requiredTables.filter(
    table => !presentTables.includes(table)
  );
  const report = {
    ok: missingTables.length === 0,
    database: identity.rows[0]?.database_name ?? null,
    user: identity.rows[0]?.database_user ?? null,
    presentTables,
    missingTables,
    rowCounts: counts,
    readOnly: true,
  };
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.ok ? 0 : 1;
} catch (error) {
  console.error(
    JSON.stringify(
      {
        ok: false,
        readOnly: true,
        error: error instanceof Error ? error.message : "CockroachDB check failed",
      },
      null,
      2
    )
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
