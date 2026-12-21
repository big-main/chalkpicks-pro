# ChalkPicks Automation TODO

## CockroachDB Cloud connector

Status: **connected; additive telemetry sidecar implemented, with production activation remaining feature-flagged**.

Scope decision: CockroachDB is an **additive enhancement layer**, not a replacement for ChalkPicks' existing Drizzle/MySQL production database. There is no planned full migration. Users, authentication, subscriptions, Stripe records, entitlements, picks, and existing production writes remain on the current system.

The connected cluster is `chalkpicks-donk` in AWS `us-west-2`, using `defaultdb`. CockroachDB is introduced only for isolated, additive workloads such as sidecar coordination, telemetry, event history, analytics, changefeed consumers, or future RAG/vector search. The existing MySQL/Drizzle production path remains authoritative.

When the connector is available, validate it read-only first:

1. Confirm the cluster/database identity and TLS connection health.
2. List schemas and tables, limiting output to metadata and non-sensitive sample rows.
3. Compare the existing Drizzle schema and indexes against CockroachDB compatibility.
4. Run `EXPLAIN` on the live-picks and subscription entitlement queries.
5. Benchmark read latency and connection pooling before considering a dual-read or migration.
6. Add an explicit feature flag and rollback path; do not switch existing production writes during validation.

The first useful demonstration should show the connector health, schema names, table names, and a bounded, redacted sample from a non-sensitive analytics table. Credentials and customer data must never be placed in source, logs, or social payloads.

## Instagram account verification

The authoritative Instagram account is now **@chalkpicks.pro**. The connector resolves to that account. Publishing remains review-gated and disabled by default; no post should be published unless an approved workflow explicitly enables it.

## CockroachDB enhancement plan — no full migration

When a CockroachDB Cloud connector is available, execute this sequence as a separate enhancement track:

1. Read-only connection check: verify cluster, database, region, TLS, and authenticated role; redact connection details.
2. Metadata inventory: list schemas, tables, indexes, constraints, and approximate row counts only.
3. Compatibility review: compare the Drizzle/MySQL schema with CockroachDB types, transaction semantics, timestamp behavior, upsert syntax, and indexing.
4. Bounded data sample: read only a non-sensitive analytics table with an explicit limit; redact identifiers and user data.
5. Query plans and latency: run bounded `EXPLAIN` checks for live picks, entitlements, and coordinator telemetry queries; record latency and connection-pool behavior.
6. Non-production proof: create an isolated branch/database and add only new enhancement tables for sidecar heartbeats, leases, provider quotas, scanner runs, telemetry, or event history; do not copy or replace core production tables.
7. Additive pilot: connect one non-critical consumer, such as sidecar telemetry or analytics history, behind a feature flag with error-rate, freshness, latency, and rollback thresholds.
8. Operational boundary: keep the existing MySQL path authoritative for users, authentication, subscriptions, Stripe records, entitlements, picks, and production writes. If CockroachDB is unavailable, the website must continue operating with graceful degradation.

The first implementation slice is documented in `docs/cockroach-telemetry-sidecar-review.md` and uses the optional `CHALKPICKS_COCKROACH_TELEMETRY_ENABLED=true` flag plus server-side `COCKROACHDB_URL`. It records sidecar heartbeats, provider quota events, and expiring job leases without blocking live scans. The reproducible forward-only schema is `db/cockroach/0001_sidecar_telemetry.sql`.

The first connector demonstration should report health, schema/table metadata, one bounded redacted analytics sample, query plans, and measured latency. It must not expose credentials, customer data, API keys, or social payload contents. No full migration, dual-write of core business data, or production database cutover is planned.
