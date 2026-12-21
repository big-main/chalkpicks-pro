import { randomUUID } from "node:crypto";
import { Pool, type PoolClient, type QueryResultRow } from "pg";
import type { LiveCoordinatorStatus, QuotaSnapshot } from "./liveStatsTypes";

const HEARTBEAT_TABLE = "chalkpicks_sidecar_heartbeats";
const LEASE_TABLE = "chalkpicks_sidecar_job_leases";
const QUOTA_TABLE = "chalkpicks_provider_quota_events";
const DEFAULT_SERVICE_NAME = "chalkpicks-web";

export type SidecarTelemetryConfig = {
  connectionString?: string;
  enabled?: boolean;
  serviceName?: string;
  sidecarId?: string;
  pool?: Pool;
};

export type SidecarHeartbeat = {
  sidecarId: string;
  serviceName: string;
  status: "ready" | "degraded" | "error" | "offline";
  version?: string;
  metadata?: Record<string, string | number | boolean | null>;
};

export type ProviderQuotaEvent = {
  provider: string;
  status: string;
  quota?: QuotaSnapshot;
  requestCount?: number;
  errorCount?: number;
  metadata?: Record<string, string | number | boolean | null>;
};

export type SidecarTelemetryStore = {
  enabled: boolean;
  sidecarId: string;
  recordHeartbeat(input: SidecarHeartbeat): Promise<boolean>;
  recordQuotaEvent(input: ProviderQuotaEvent): Promise<boolean>;
  tryAcquireLease(input: {
    jobKey: string;
    ownerId: string;
    leaseToken: string;
    leaseSeconds: number;
  }): Promise<boolean>;
  releaseLease(input: {
    jobKey: string;
    ownerId: string;
    leaseToken: string;
  }): Promise<boolean>;
  close(): Promise<void>;
};

function asSafeMetadata(
  metadata: Record<string, string | number | boolean | null> | undefined
): Record<string, string | number | boolean | null> {
  if (!metadata) return {};
  return Object.fromEntries(
    Object.entries(metadata).filter(([key, value]) => {
      if (!/^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/.test(key)) return false;
      if (typeof value === "string" && value.length > 256) return false;
      return (
        value === null || ["string", "number", "boolean"].includes(typeof value)
      );
    })
  );
}

function safeInteger(value: number | undefined): number | null {
  return value !== undefined && Number.isSafeInteger(value) ? value : null;
}

function defaultSidecarId(): string {
  return process.env.CHALKPICKS_SIDECAR_ID?.trim() || `web-${process.pid}`;
}

function defaultServiceName(): string {
  return process.env.CHALKPICKS_SIDECAR_SERVICE?.trim() || DEFAULT_SERVICE_NAME;
}

function telemetryEnabled(config: SidecarTelemetryConfig): boolean {
  return (
    (config.enabled ??
      process.env.CHALKPICKS_COCKROACH_TELEMETRY_ENABLED === "true") &&
    Boolean(config.connectionString ?? process.env.COCKROACHDB_URL)
  );
}

async function safeQuery<T extends QueryResultRow>(
  pool: Pool,
  text: string,
  values: unknown[]
): Promise<T[]> {
  const result = await pool.query<T>(text, values);
  return result.rows;
}

class DisabledSidecarTelemetryStore implements SidecarTelemetryStore {
  enabled = false;
  sidecarId: string;

  constructor(sidecarId = defaultSidecarId()) {
    this.sidecarId = sidecarId;
  }

  async recordHeartbeat(): Promise<boolean> {
    return false;
  }

  async recordQuotaEvent(): Promise<boolean> {
    return false;
  }

  async tryAcquireLease(): Promise<boolean> {
    return false;
  }

  async releaseLease(): Promise<boolean> {
    return false;
  }

  async close(): Promise<void> {}
}

class CockroachSidecarTelemetryStore implements SidecarTelemetryStore {
  enabled = true;
  sidecarId: string;

  constructor(
    private readonly pool: Pool,
    private readonly config: Required<
      Pick<SidecarTelemetryConfig, "serviceName" | "sidecarId">
    >
  ) {
    this.sidecarId = config.sidecarId;
  }

  async recordHeartbeat(input: SidecarHeartbeat): Promise<boolean> {
    try {
      await safeQuery(
        this.pool,
        `INSERT INTO ${HEARTBEAT_TABLE}
          (sidecar_id, service_name, status, version, last_seen_at, metadata, updated_at)
         VALUES ($1, $2, $3, $4, now(), $5::JSONB, now())
         ON CONFLICT (sidecar_id) DO UPDATE SET
           service_name = excluded.service_name,
           status = excluded.status,
           version = excluded.version,
           last_seen_at = excluded.last_seen_at,
           metadata = excluded.metadata,
           updated_at = excluded.updated_at`,
        [
          input.sidecarId,
          input.serviceName,
          input.status,
          input.version ?? null,
          JSON.stringify(asSafeMetadata(input.metadata)),
        ]
      );
      return true;
    } catch {
      return false;
    }
  }

  async recordQuotaEvent(input: ProviderQuotaEvent): Promise<boolean> {
    try {
      await safeQuery(
        this.pool,
        `INSERT INTO ${QUOTA_TABLE}
          (provider, observed_at, status, remaining, used, last_cost, retry_after_ms, request_count, error_count, metadata)
         VALUES ($1, now(), $2, $3, $4, $5, $6, $7, $8, $9::JSONB)`,
        [
          input.provider,
          input.status,
          safeInteger(input.quota?.remaining),
          safeInteger(input.quota?.used),
          safeInteger(input.quota?.lastCost),
          safeInteger(input.quota?.retryAfterMs),
          input.requestCount ?? 0,
          input.errorCount ?? 0,
          JSON.stringify(asSafeMetadata(input.metadata)),
        ]
      );
      return true;
    } catch {
      return false;
    }
  }

  async tryAcquireLease(input: {
    jobKey: string;
    ownerId: string;
    leaseToken: string;
    leaseSeconds: number;
  }): Promise<boolean> {
    if (!Number.isInteger(input.leaseSeconds) || input.leaseSeconds <= 0)
      return false;
    let client: PoolClient | undefined;
    try {
      client = await this.pool.connect();
      await client.query("BEGIN");
      const rows = await client.query<{
        owner_id: string;
        lease_token: string;
        lease_expires_at: Date;
      }>(
        `SELECT owner_id, lease_token, lease_expires_at
           FROM ${LEASE_TABLE}
          WHERE job_key = $1
          FOR UPDATE`,
        [input.jobKey]
      );
      const existing = rows.rows[0];
      const available =
        !existing ||
        new Date(existing.lease_expires_at).getTime() <= Date.now() ||
        (existing.owner_id === input.ownerId &&
          existing.lease_token === input.leaseToken);
      if (!available) {
        await client.query("ROLLBACK");
        return false;
      }
      await client.query(
        `INSERT INTO ${LEASE_TABLE}
          (job_key, owner_id, lease_token, status, lease_expires_at, updated_at)
         VALUES ($1, $2, $3, 'leased', now() + ($4::INT8 * INTERVAL '1 second'), now())
         ON CONFLICT (job_key) DO UPDATE SET
           owner_id = excluded.owner_id,
           lease_token = excluded.lease_token,
           status = excluded.status,
           lease_expires_at = excluded.lease_expires_at,
           updated_at = excluded.updated_at`,
        [input.jobKey, input.ownerId, input.leaseToken, input.leaseSeconds]
      );
      await client.query("COMMIT");
      return true;
    } catch {
      if (client) await client.query("ROLLBACK").catch(() => undefined);
      return false;
    } finally {
      client?.release();
    }
  }

  async releaseLease(input: {
    jobKey: string;
    ownerId: string;
    leaseToken: string;
  }): Promise<boolean> {
    try {
      const result = await this.pool.query(
        `UPDATE ${LEASE_TABLE}
            SET status = 'released', last_completed_at = now(), updated_at = now()
          WHERE job_key = $1 AND owner_id = $2 AND lease_token = $3`,
        [input.jobKey, input.ownerId, input.leaseToken]
      );
      return result.rowCount === 1;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export function createSidecarTelemetryStore(
  config: SidecarTelemetryConfig = {}
): SidecarTelemetryStore {
  const sidecarId = config.sidecarId ?? defaultSidecarId();
  if (!telemetryEnabled(config))
    return new DisabledSidecarTelemetryStore(sidecarId);
  const pool =
    config.pool ??
    new Pool({
      connectionString: config.connectionString ?? process.env.COCKROACHDB_URL,
      max: 2,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 2_000,
      application_name: "chalkpicks-sidecar-telemetry",
      ssl: { rejectUnauthorized: true },
    });
  return new CockroachSidecarTelemetryStore(pool, {
    serviceName: config.serviceName ?? defaultServiceName(),
    sidecarId,
  });
}

let defaultStore: SidecarTelemetryStore | undefined;

export function getSidecarTelemetryStore(): SidecarTelemetryStore {
  defaultStore ??= createSidecarTelemetryStore();
  return defaultStore;
}

export async function recordLiveCoordinatorTelemetry(
  status: LiveCoordinatorStatus
): Promise<{
  enabled: boolean;
  heartbeatRecorded: boolean;
  quotaRecorded: boolean;
}> {
  const store = getSidecarTelemetryStore();
  if (!store.enabled) {
    return { enabled: false, heartbeatRecorded: false, quotaRecorded: false };
  }
  const heartbeatRecorded = await store.recordHeartbeat({
    sidecarId: store.sidecarId,
    serviceName: defaultServiceName(),
    status: status.status === "idle" ? "offline" : status.status,
    version: process.env.npm_package_version,
    metadata: {
      pollCount: status.pollCount,
      cacheHits: status.cacheHits,
      cacheMisses: status.cacheMisses,
      freshGameCount: status.freshGameCount,
      freshPropCount: status.freshPropCount,
      inFlight: status.inFlight,
    },
  });
  const quotaRecorded = status.quota
    ? await store.recordQuotaEvent({
        provider: status.oddsProvider.provider,
        status: status.oddsProvider.status,
        quota: status.quota,
        requestCount: status.oddsProvider.requestCount,
        errorCount: status.oddsProvider.errorCount,
      })
    : false;
  return { enabled: true, heartbeatRecorded, quotaRecorded };
}

export function newLeaseToken(): string {
  return randomUUID();
}

export function resetSidecarTelemetryStoreForTests(): void {
  defaultStore = undefined;
}
