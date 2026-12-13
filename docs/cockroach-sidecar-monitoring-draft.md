# CockroachDB Sidecar Monitoring Draft

## Status and boundary

This is a deployment draft, not a claim that monitoring is live. The current ChalkPicks application writes optional sidecar telemetry to CockroachDB, but it does not yet expose a Prometheus `/metrics` endpoint or run a metrics exporter. The metric names in this document are the instrumentation contract for a future metrics bridge.

MySQL/Drizzle remains authoritative for users, authentication, Stripe, subscriptions, entitlements, picks, and all core production writes. These dashboards and alerts observe only non-critical sidecar coordination and telemetry. If CockroachDB or the metrics bridge is unavailable, the application must continue its existing safe no-op behavior.

## Files

- `ops/prometheus/cockroach-sidecar.rules.yml` — Prometheus alert rules to load after the metrics contract is implemented.
- `ops/grafana/chalkpicks-cockroach-sidecar-dashboard.json` — importable Grafana dashboard draft using a Prometheus datasource.
- `db/cockroach/0001_sidecar_telemetry.sql` — source tables being observed; this monitoring draft does not alter them.

## Future metrics contract

The future exporter or `/metrics` route should expose these names with bounded, low-cardinality labels:

| Metric                                              | Type      | Recommended labels                     | Meaning                                                                           |
| --------------------------------------------------- | --------- | -------------------------------------- | --------------------------------------------------------------------------------- |
| `chalkpicks_sidecar_heartbeat_age_seconds`          | gauge     | `environment`, `service`, `sidecar_id` | Seconds since the latest persisted heartbeat.                                     |
| `chalkpicks_sidecar_job_lease_active`               | gauge     | `environment`, `service`, `job_key`    | Whether a lease is currently active (`0` or `1`). Do not use owner IDs as labels. |
| `chalkpicks_sidecar_job_lease_contention_total`     | counter   | `environment`, `service`, `job_key`    | Lease claims rejected because another unexpired lease exists.                     |
| `chalkpicks_provider_quota_remaining`               | gauge     | `environment`, `provider`              | Latest provider quota remaining, never including credentials or request URLs.     |
| `chalkpicks_provider_quota_events_total`            | counter   | `environment`, `provider`, `status`    | Count of recorded quota observations.                                             |
| `chalkpicks_sidecar_telemetry_write_failures_total` | counter   | `environment`, `service`, `operation`  | Dropped telemetry writes by safe operation name.                                  |
| `chalkpicks_sidecar_scan_duration_seconds`          | histogram | `environment`, `service`               | Duration of sidecar scans, with bounded buckets.                                  |

The exporter should query bounded, recent telemetry rows and avoid exporting arbitrary metadata, user identifiers, payment data, connection strings, SQL text, lease tokens, or error bodies. Prefer recording metrics in-process at write/scan time rather than polling the tables for every scrape.

## Prometheus scrape contract

When a metrics endpoint exists, add a protected scrape job similar to this. Keep the endpoint private to the monitoring network and use a service-discovery mechanism appropriate to the deployment:

```yaml
scrape_configs:
  - job_name: chalkpicks-sidecar
    scheme: https
    metrics_path: /metrics
    static_configs:
      - targets: ["chalkpicks-sidecar.internal:3000"]
        labels:
          environment: production
          service: chalkpicks-sidecar
    scrape_interval: 30s
    scrape_timeout: 10s
```

For staging, use a separate job or target with `environment: staging`; never mix staging and production series under the same static label. If the endpoint requires authentication, configure it through the Prometheus secret mechanism or service mesh, not in this repository. Do not put `COCKROACHDB_URL` or any token in scrape labels, dashboard JSON, GitHub Actions logs, or committed YAML.

Load the alert group with Prometheus rule-file configuration, then validate it before reload:

```bash
promtool check rules ops/prometheus/cockroach-sidecar.rules.yml
```

## Alert severity and response

- **Warning:** stale heartbeat, elevated lease contention, low provider quota, telemetry write failures, or high scan p95. Investigate sidecar health, duplicate workers, provider polling, and CockroachDB connectivity; do not page for an isolated dropped telemetry event.
- **Critical:** no heartbeat metric for five minutes or quota at/exhausted below zero. Confirm exporter/sidecar availability and provider safeguards. Live features must fail closed to stale/unavailable or WATCH/PASS states; never fabricate a PLAY or bypass provider limits.
- **Dashboard-only:** lease-active and quota-event volume are diagnostic signals and should not page by themselves.

Tune thresholds against observed staging data before production paging. The initial draft uses a 90-second heartbeat age, 2-minute persistence, quota below 10, and scan p95 above 5 seconds; these are starting points, not SLO claims.

## Grafana deployment

Import the JSON dashboard, select the Prometheus datasource, and apply a folder permission that permits operators to view but not edit production datasource credentials. Add environment and service variables at the datasource/query layer if the deployment has multiple clusters. Do not add connection strings or API keys to dashboard variables. Keep the dashboard tagged `draft` until the future metrics endpoint has been verified in both staging and production.

## GitHub Actions and staging secrets

The PR smoke workflow at `.github/workflows/cockroach-staging-smoke.yml` uses `pull_request`, least-privilege `contents: read`, and checks out the trusted base revision. It runs the read-only `pnpm cockroach:check` only for same-repository pull requests. Fork pull requests receive no staging secret and instead run deterministic sidecar fixture tests; this avoids executing untrusted fork code with database credentials. Configure `COCKROACHDB_STAGING_URL` as a GitHub **Environment secret** in the `staging` environment, with access limited to the repository's trusted workflow. The URL must be server-only and must never be printed.

The smoke check performs database identity, expected-table existence, and bounded row-count reads only. It does not insert, update, migrate, or query MySQL. Rotate the staging connection string through the CockroachDB/GitHub secret managers if it is ever exposed; do not repair exposure by adding redaction to logs after the fact.

## Rollout checklist

1. Implement and test the future `/metrics` endpoint or exporter with fixture-only tests and bounded labels.
2. Confirm the exact metric names and types with `promtool` and a staging scrape.
3. Tune alert thresholds from real staging observations; keep staging and production labels separate.
4. Import the dashboard and verify panels show `No data` rather than misleading zeros when telemetry is disabled.
5. Enable Prometheus rules only after the exporter is live, then route warning and critical alerts through the existing on-call policy.
6. Keep CockroachDB telemetry optional and disable it by unsetting `CHALKPICKS_COCKROACH_TELEMETRY_ENABLED` if it threatens application latency.
