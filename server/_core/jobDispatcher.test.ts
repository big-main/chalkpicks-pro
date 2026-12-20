import { describe, expect, it, vi } from "vitest";
import express from "express";
import { createServer, type Server } from "node:http";

vi.mock("../db", () => ({ getDb: vi.fn(async () => null) }));
vi.mock("../scheduler", () => ({
  runDailyPicksJob: vi.fn(),
  runGameResultsJob: vi.fn(),
}));
vi.mock("../services/closingLineJob", () => ({
  runClosingLineJob: vi.fn(),
}));
vi.mock("../notificationService", () => ({
  sendDailyDigestToAllUsers: vi.fn(),
}));

import {
  isDue,
  JOBS,
  registerJobRoutes,
  type JobDefinition,
} from "./jobDispatcher";

const daily = (hourUTC: number): JobDefinition => ({
  name: "t",
  schedule: { kind: "daily", hourUTC },
  run: async () => {},
});
const interval = (everyMs: number): JobDefinition => ({
  name: "t",
  schedule: { kind: "interval", everyMs },
  run: async () => {},
});
const utc = (h: number, m = 0, d = 19) => Date.UTC(2026, 11, d, h, m);

describe("isDue: daily jobs fire once per UTC day, at or after their hour", () => {
  it("is not due before the hour", () => {
    expect(isDue(daily(6), utc(5, 59), utc(5, 59) - 1 * 86400000)).toBe(false);
  });
  it("is due at the hour when last run was yesterday", () => {
    expect(isDue(daily(6), utc(5, 50, 18), utc(6, 0))).toBe(true);
  });
  it("is due on a later tick in the same hour if the earlier one never succeeded", () => {
    expect(isDue(daily(6), utc(5, 0, 19), utc(6, 10))).toBe(true);
  });
  it("is not due again once it succeeded today", () => {
    expect(isDue(daily(6), utc(6, 0), utc(6, 20))).toBe(false);
  });
  it("catches up after downtime that spanned the hour", () => {
    expect(isDue(daily(13), utc(9, 0, 18), utc(15, 0))).toBe(true);
  });
});

describe("isDue: interval jobs", () => {
  it("is due once the interval has elapsed", () => {
    expect(isDue(interval(600000), 1000, 1000 + 600000)).toBe(true);
  });
  it("is not due inside the interval", () => {
    expect(isDue(interval(600000), 1000, 1000 + 599999)).toBe(false);
  });
});

describe("schedule table preserves the previous job schedule (UTC)", () => {
  const byName = Object.fromEntries(JOBS.map(j => [j.name, j.schedule]));
  it("matches the legacy in-process schedule", () => {
    expect(byName["daily-picks"]).toEqual({ kind: "daily", hourUTC: 6 });
    expect(byName["game-results-morning"]).toEqual({
      kind: "daily",
      hourUTC: 8,
    });
    expect(byName["game-results-evening"]).toEqual({
      kind: "daily",
      hourUTC: 20,
    });
    expect(byName["daily-digest"]).toEqual({ kind: "daily", hourUTC: 13 });
    expect(byName["closing-line"]).toEqual({
      kind: "interval",
      everyMs: 600000,
    });
  });
});

describe("dispatcher routes require the scheduler secret", () => {
  async function start() {
    const app = express();
    registerJobRoutes(app);
    const server: Server = createServer(app);
    await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("no port");
    return { server, origin: `http://127.0.0.1:${addr.port}` };
  }

  it("fails closed when SCHEDULER_SECRET is not configured", async () => {
    vi.stubEnv("SCHEDULER_SECRET", "");
    const { server, origin } = await start();
    try {
      const r = await fetch(`${origin}/api/internal/scheduler/tick`, {
        method: "POST",
      });
      expect(r.status).toBe(401);
    } finally {
      server.closeAllConnections();
      await new Promise<void>(r => server.close(() => r()));
      vi.unstubAllEnvs();
    }
  });

  it("rejects a wrong secret and an unknown job name", async () => {
    const secret = "x".repeat(40);
    vi.stubEnv("SCHEDULER_SECRET", secret);
    const { server, origin } = await start();
    try {
      const bad = await fetch(`${origin}/api/internal/scheduler/tick`, {
        method: "POST",
        headers: { "x-scheduler-secret": "wrong" },
      });
      expect(bad.status).toBe(401);
      const unknown = await fetch(
        `${origin}/api/internal/scheduler/jobs/nope`,
        {
          method: "POST",
          headers: { "x-scheduler-secret": secret },
        }
      );
      expect(unknown.status).toBe(404);
    } finally {
      server.closeAllConnections();
      await new Promise<void>(r => server.close(() => r()));
      vi.unstubAllEnvs();
    }
  });
});
