import { describe, expect, it } from "vitest";
import type { Pool } from "pg";
import {
  createSidecarTelemetryStore,
  resetSidecarTelemetryStoreForTests,
} from "./cockroachSidecarTelemetry";

function fakePool(options: { existingLease?: boolean } = {}) {
  const queries: Array<{ text: string; values?: unknown[] }> = [];
  const client = {
    query: async (text: string, values?: unknown[]) => {
      queries.push({ text, values });
      if (text.includes("SELECT owner_id")) {
        return {
          rows: options.existingLease
            ? [
                {
                  owner_id: "other-worker",
                  lease_token: "other-token",
                  lease_expires_at: new Date(Date.now() + 60_000),
                },
              ]
            : [],
        };
      }
      return { rows: [], rowCount: 1 };
    },
    release: () => undefined,
  };
  return {
    pool: {
      query: async (text: string, values?: unknown[]) => {
        queries.push({ text, values });
        return { rows: [], rowCount: 1 };
      },
      connect: async () => client,
      end: async () => undefined,
    } as unknown as Pool,
    queries,
  };
}

describe("CockroachDB sidecar telemetry", () => {
  it("fails closed when telemetry is not configured", async () => {
    resetSidecarTelemetryStoreForTests();
    const store = createSidecarTelemetryStore({ enabled: false });

    await expect(
      store.recordHeartbeat({
        sidecarId: "test-sidecar",
        serviceName: "test",
        status: "ready",
      })
    ).resolves.toBe(false);
    expect(store.enabled).toBe(false);
  });

  it("writes only bounded operational metadata through parameterized queries", async () => {
    const fixture = fakePool();
    const store = createSidecarTelemetryStore({
      enabled: true,
      connectionString: "postgresql://fixture.invalid/defaultdb",
      pool: fixture.pool,
      sidecarId: "test-sidecar",
    });

    await expect(
      store.recordHeartbeat({
        sidecarId: "test-sidecar",
        serviceName: "test",
        status: "ready",
        metadata: {
          pollCount: 3,
          "bad key": "discarded",
          oversized: "x".repeat(300),
        },
      })
    ).resolves.toBe(true);
    await expect(
      store.recordQuotaEvent({
        provider: "odds-api",
        status: "healthy",
        quota: { remaining: 25, retryAfterMs: 0 },
        requestCount: 4,
      })
    ).resolves.toBe(true);

    expect(fixture.queries).toHaveLength(2);
    expect(fixture.queries[0]?.text).toContain("chalkpicks_sidecar_heartbeats");
    expect(fixture.queries[0]?.values?.join(" ")).not.toContain("bad key");
    expect(fixture.queries[0]?.values?.join(" ")).not.toContain(
      "x".repeat(300)
    );
    expect(fixture.queries[1]?.text).toContain(
      "chalkpicks_provider_quota_events"
    );
  });

  it("does not steal an active lease and acquires an available one", async () => {
    const occupied = fakePool({ existingLease: true });
    const occupiedStore = createSidecarTelemetryStore({
      enabled: true,
      connectionString: "postgresql://fixture.invalid/defaultdb",
      pool: occupied.pool,
    });
    await expect(
      occupiedStore.tryAcquireLease({
        jobKey: "live-scan",
        ownerId: "new-worker",
        leaseToken: "new-token",
        leaseSeconds: 30,
      })
    ).resolves.toBe(false);

    const available = fakePool();
    const availableStore = createSidecarTelemetryStore({
      enabled: true,
      connectionString: "postgresql://fixture.invalid/defaultdb",
      pool: available.pool,
    });
    await expect(
      availableStore.tryAcquireLease({
        jobKey: "live-scan",
        ownerId: "new-worker",
        leaseToken: "new-token",
        leaseSeconds: 30,
      })
    ).resolves.toBe(true);
    await expect(
      availableStore.releaseLease({
        jobKey: "live-scan",
        ownerId: "new-worker",
        leaseToken: "new-token",
      })
    ).resolves.toBe(true);
  });
});
