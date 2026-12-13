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

The authoritative Instagram account is now **@chalkpicks.pro**. The connector resolves to that account. Publishing remains review-gated and disabled by default; no post should be published unless an approved workflow explicitly enables it.

## CockroachDB integration plan

When a CockroachDB Cloud connector is available, execute this sequence without changing production writes:

1. Read-only connection check: verify cluster, database, region, TLS, and authenticated role; redact connection details.
2. Metadata inventory: list schemas, tables, indexes, constraints, and approximate row counts only.
3. Compatibility review: compare the Drizzle/MySQL schema with CockroachDB types, transaction semantics, timestamp behavior, upsert syntax, and indexing.
4. Bounded data sample: read only a non-sensitive analytics table with an explicit limit; redact identifiers and user data.
5. Query plans and latency: run bounded `EXPLAIN` checks for live picks, entitlements, and coordinator telemetry queries; record latency and connection-pool behavior.
6. Non-production proof: create an isolated branch/database, apply a generated migration, run fixtures and the existing test suite, and compare results against MySQL.
7. Dual-read pilot: add a feature flag for read-only analytics traffic, with error-rate, freshness, latency, and rollback thresholds.
8. Migration decision: prepare a separately reviewed migration and rollback runbook. Do not switch subscription or user-data writes until reconciliation, backup, restore, and rollback tests pass.

The first connector demonstration should report health, schema/table metadata, one bounded redacted analytics sample, query plans, and measured latency. It must not expose credentials, customer data, API keys, or social payload contents.
