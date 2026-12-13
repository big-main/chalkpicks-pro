# ChalkPicks Automation TODO

## CockroachDB Cloud connector

Status: **blocked pending connector availability and account authorization**.

The current task connector inventory does not expose a CockroachDB Cloud MCP connector. No CockroachDB data was fetched, and the ChalkPicks production database configuration was not changed. The application currently uses its existing Drizzle/MySQL path; replacing it without a verified connection string, schema compatibility check, and migration plan would risk subscriptions, picks, and user data.

When the connector is available, validate it read-only first:

1. Confirm the cluster/database identity and TLS connection health.
2. List schemas and tables, limiting output to metadata and non-sensitive sample rows.
3. Compare the existing Drizzle schema and indexes against CockroachDB compatibility.
4. Run `EXPLAIN` on the live-picks and subscription entitlement queries.
5. Benchmark read latency and connection pooling before considering a dual-read or migration.
6. Add an explicit feature flag and rollback path; do not switch production writes during validation.

The first useful demonstration should show the connector health, schema names, table names, and a bounded, redacted sample from a non-sensitive analytics table. Credentials and customer data must never be placed in source, logs, or social payloads.

## Instagram account verification

The authenticated Instagram connector currently resolves to **@chalkpicks.pro**, while the configured publishing preference is **@chalkpicks**. Publishing remains disabled until the connector is attached to the intended account.
