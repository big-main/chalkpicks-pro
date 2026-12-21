# CockroachDB Telemetry Sidecar Architectural Review

## Decision

Use CockroachDB as an optional operational sidecar for ChalkPicks. The existing Drizzle/MySQL database remains authoritative for users, authentication, subscriptions, Stripe records, entitlements, picks, and all core production writes. No migration or mandatory dual-write is part of this feature.

## Implemented slice

The application now includes an optional `cockroachSidecarTelemetry` service. It activates only when both of these are true:

```text
CHALKPICKS_COCKROACH_TELEMETRY_ENABLED=true
COCKROACHDB_URL=<server-side CockroachDB connection string>
```

If either setting is absent, the service is disabled and returns safe no-op results. A CockroachDB timeout or write failure does not block live scans or premium responses.

The service supports:

- Sidecar heartbeat upserts
- Provider quota event append-only records
- Transactional job leases with owner/token checks and expiry
- Lease release after successful work
- Redacted, bounded operational metadata

The live-props premium route and protected admin coordinator procedures submit telemetry asynchronously. Their existing read-only response contracts and premium/admin access controls are unchanged.

## CockroachDB tables

The connected `chalkpicks-donk` cluster uses `defaultdb` for these isolated tables:

- `chalkpicks_sidecar_heartbeats`
- `chalkpicks_sidecar_job_leases`
- `chalkpicks_provider_quota_events`

These tables contain service health, quota, lease, and timing metadata only. They do not contain customer records, payment information, user entitlements, or pick ownership data.

The reproducible forward-only schema is [db/cockroach/0001_sidecar_telemetry.sql](../db/cockroach/0001_sidecar_telemetry.sql). It is idempotent for fresh staging setup, creates the three tables and operational indexes, and contains no destructive statements.

## Sidecar job-lease pattern

A future quant worker can claim a job with a unique `job_key`, `owner_id`, and random `lease_token`. The transaction locks the existing row, rejects an unexpired lease owned by another worker, and updates or inserts the lease with an expiry. A worker can release only its own matching token. Expired leases can be reclaimed. This prevents duplicate scans without changing the live-prop evaluator or requiring Redis.

## Rate-limit telemetry pattern

Provider quota snapshots are recorded as operational events with provider, status, remaining quota, usage, request cost, retry delay, request count, and error count. The existing provider remains responsible for enforcing quota protection. CockroachDB stores the history for admin visibility, incident analysis, and future alerting; it does not authorize a request or override provider limits.

## Failure and rollback behavior

- Feature flag off: no CockroachDB connection is created.
- Missing connection string: no-op store; MySQL path is untouched.
- CockroachDB unavailable: telemetry is dropped safely; live scan response continues.
- Bad metadata: unsafe keys and oversized strings are discarded.
- Stale, missing, suspended, or unpriced sports data: existing WATCH/PASS behavior remains unchanged.
- Rollback: unset the feature flag and connection string; no core data rollback is required.

## Validation

Fixture tests cover disabled fallback, parameterized metadata writes, redaction, active-lease protection, available-lease acquisition, and lease release. TypeScript and focused tests must pass before delivery. Connector verification is read-only after table creation: inspect table schemas and run bounded metadata queries; never dump customer data or credentials.

The connected-cluster review completed against `chalkpicks-donk` / `defaultdb`:

- The three expected tables were present in the `public` schema.
- Heartbeat, lease, and quota-event row counts were all `0` before application activation.
- The bounded quota-history `EXPLAIN` used a full scan plus top-k ordering and recommended a non-core index on `observed_at DESC` storing provider/status/quota fields. Add that index only through the approved CockroachDB migration path after measuring event volume; it is not required for the feature flag to remain off.
- No CockroachDB queries were running at review time.
- No MySQL tables, core application records, credentials, or customer data were read or changed.

## Staging smoke check

After configuring the staging-only server secrets, run:

```bash
pnpm cockroach:check
```

The script refuses to run unless `CHALKPICKS_COCKROACH_TELEMETRY_ENABLED=true` and `COCKROACHDB_URL` are present. It uses one connection, verifies the current database/user, checks for the three expected public tables, and reads only bounded row counts. It performs no inserts, updates, schema changes, or MySQL queries. The script is `scripts/check-cockroach-sidecar.mjs`.
