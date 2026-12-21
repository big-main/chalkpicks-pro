-- ChalkPicks CockroachDB additive sidecar telemetry schema
--
-- Scope: operational sidecar data only. This migration does not modify the
-- existing Drizzle/MySQL database or any ChalkPicks core business tables.
--
-- Apply with a least-privilege staging/service user against the intended
-- CockroachDB database. Review the target cluster and database first.
-- No destructive statements are included. Rollback is performed by
-- disabling CHALKPICKS_COCKROACH_TELEMETRY_ENABLED and removing the sidecar
-- connection from the deployment; table cleanup requires a separate reviewed
-- change.

CREATE TABLE IF NOT EXISTS public.chalkpicks_sidecar_heartbeats (
  sidecar_id STRING NOT NULL,
  service_name STRING NOT NULL,
  status STRING NOT NULL,
  version STRING NULL,
  last_seen_at TIMESTAMPTZ NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}':::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chalkpicks_sidecar_heartbeats_pkey PRIMARY KEY (sidecar_id ASC),
  CONSTRAINT chalkpicks_sidecar_heartbeats_status_ck
    CHECK (status IN ('ready', 'degraded', 'error', 'offline'))
);

CREATE TABLE IF NOT EXISTS public.chalkpicks_sidecar_job_leases (
  job_key STRING NOT NULL,
  owner_id STRING NOT NULL,
  lease_token STRING NOT NULL,
  status STRING NOT NULL,
  lease_expires_at TIMESTAMPTZ NOT NULL,
  last_completed_at TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chalkpicks_sidecar_job_leases_pkey PRIMARY KEY (job_key ASC),
  CONSTRAINT chalkpicks_sidecar_job_leases_status_ck
    CHECK (status IN ('leased', 'released', 'failed'))
);

CREATE TABLE IF NOT EXISTS public.chalkpicks_provider_quota_events (
  event_id UUID NOT NULL DEFAULT gen_random_uuid(),
  provider STRING NOT NULL,
  observed_at TIMESTAMPTZ NOT NULL,
  status STRING NOT NULL,
  remaining INT8 NULL,
  used INT8 NULL,
  last_cost INT8 NULL,
  retry_after_ms INT8 NULL,
  request_count INT8 NOT NULL DEFAULT 0,
  error_count INT8 NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}':::JSONB,
  CONSTRAINT chalkpicks_provider_quota_events_pkey PRIMARY KEY (event_id ASC),
  CONSTRAINT chalkpicks_provider_quota_events_nonnegative_ck
    CHECK (
      (remaining IS NULL OR remaining >= 0) AND
      (used IS NULL OR used >= 0) AND
      (last_cost IS NULL OR last_cost >= 0) AND
      (retry_after_ms IS NULL OR retry_after_ms >= 0) AND
      request_count >= 0 AND
      error_count >= 0
    )
);

-- Operational read paths used by the future admin telemetry view and lease
-- reaper. These indexes are additive and do not affect core MySQL workloads.
CREATE INDEX IF NOT EXISTS chalkpicks_sidecar_heartbeats_last_seen_idx
  ON public.chalkpicks_sidecar_heartbeats (last_seen_at DESC)
  STORING (service_name, status, version);

CREATE INDEX IF NOT EXISTS chalkpicks_sidecar_job_leases_expiry_idx
  ON public.chalkpicks_sidecar_job_leases (lease_expires_at ASC)
  STORING (owner_id, status, updated_at);

CREATE INDEX IF NOT EXISTS chalkpicks_provider_quota_events_observed_idx
  ON public.chalkpicks_provider_quota_events (observed_at DESC)
  STORING (provider, status, remaining, retry_after_ms);

-- Recommended post-migration checks. Run separately as read-only statements:
-- SELECT table_name FROM information_schema.tables
--  WHERE table_schema = 'public'
--    AND table_name IN (
--      'chalkpicks_sidecar_heartbeats',
--      'chalkpicks_sidecar_job_leases',
--      'chalkpicks_provider_quota_events'
--    )
--  LIMIT 10;
-- SELECT count(*) AS heartbeat_rows
--   FROM public.chalkpicks_sidecar_heartbeats;
-- SELECT count(*) AS lease_rows
--   FROM public.chalkpicks_sidecar_job_leases;
-- SELECT count(*) AS quota_event_rows
--   FROM public.chalkpicks_provider_quota_events;
