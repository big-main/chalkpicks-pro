/**
 * External job dispatcher.
 *
 * Replaces the in-process timers in server/scheduler.ts when
 * SCHEDULER_MODE=external. This keeps timers out of web processes that may
 * sleep or scale horizontally, where in-process timers can stop or duplicate.
 *
 * An external scheduler (for example, a hosted cron service) calls
 * POST /api/internal/scheduler/tick on its chosen cadence. The tick runs every
 * job that is due, so one scheduled request can coordinate all supported jobs.
 *
 * Safety:
 *  - Each job takes a row lock in `job_locks` (conditional UPDATE), so two
 *    instances or two overlapping ticks cannot run the same job at once.
 *  - last_run_at advances only when a run succeeds. A failed run is retried on
 *    the next tick. Daily-picks is excluded until a deterministic model exists;
 *    daily-digest is excluded until per-recipient email idempotency is added.
 */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Express, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { getDb } from "../db";
import { verifyServiceSecret } from "./serviceAuth";
import { runGameResultsJob } from "../scheduler";
import { runClosingLineJob } from "../services/closingLineJob";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

export type JobSchedule =
  { kind: "daily"; hourUTC: number } | { kind: "interval"; everyMs: number };

export type JobDefinition = {
  name: string;
  schedule: JobSchedule;
  run: () => Promise<unknown>;
};

const LOCK_TTL_MS = 30 * 60 * 1000;
const LOCK_HEARTBEAT_MS = 10 * 60 * 1000;
const MIN = 60 * 1000;

export const JOBS: JobDefinition[] = [
  {
    name: "game-results-morning",
    schedule: { kind: "daily", hourUTC: 8 },
    run: runGameResultsJob,
  },
  {
    name: "game-results-evening",
    schedule: { kind: "daily", hourUTC: 20 },
    run: runGameResultsJob,
  },
  {
    name: "closing-line",
    schedule: { kind: "interval", everyMs: 10 * MIN },
    run: runClosingLineJob,
  },
];

const findJob = (name: string) => JOBS.find(j => j.name === name);

async function ensureLockTable(db: Db): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS job_locks (
      name VARCHAR(64) NOT NULL PRIMARY KEY,
      locked_until BIGINT NOT NULL DEFAULT 0,
      last_run_at BIGINT NOT NULL DEFAULT 0,
      lock_token VARCHAR(64) NULL
    )
  `);
  try {
    await db.execute(sql`ALTER TABLE job_locks ADD COLUMN lock_token VARCHAR(64) NULL`);
  } catch (err) {
    const error = err as { code?: string; errno?: number };
    if (error.code !== "ER_DUP_FIELDNAME" && error.errno !== 1060) throw err;
  }
}

/** mysql2 returns [ResultSetHeader, ...] for writes; drizzle may unwrap it. */
function affectedRows(result: unknown): number {
  const r = result as any;
  const header = Array.isArray(r) ? r[0] : r;
  return Number(header?.affectedRows ?? 0);
}

async function readLastRun(db: Db, name: string): Promise<number> {
  const res: any = await db.execute(
    sql`SELECT last_run_at AS lastRunAt FROM job_locks WHERE name = ${name}`
  );
  const rows = Array.isArray(res) ? res[0] : res;
  return Number(rows?.[0]?.lastRunAt ?? 0);
}

async function acquireLock(db: Db, name: string, now: number, token: string): Promise<boolean> {
  await db.execute(sql`INSERT IGNORE INTO job_locks (name, locked_until, last_run_at, lock_token) VALUES (${name}, 0, 0, NULL)`);
  const res = await db.execute(sql`UPDATE job_locks SET locked_until = ${now + LOCK_TTL_MS}, lock_token = ${token} WHERE name = ${name} AND locked_until < ${now}`);
  return affectedRows(res) === 1;
}

async function renewLock(db: Db, name: string, token: string): Promise<boolean> {
  const res = await db.execute(sql`UPDATE job_locks SET locked_until = ${Date.now() + LOCK_TTL_MS} WHERE name = ${name} AND lock_token = ${token}`);
  return affectedRows(res) === 1;
}

async function releaseLock(db: Db, name: string, token: string, succeeded: boolean, now: number): Promise<void> {
  if (succeeded) {
    await db.execute(sql`UPDATE job_locks SET locked_until = 0, lock_token = NULL, last_run_at = ${now} WHERE name = ${name} AND lock_token = ${token}`);
  } else {
    await db.execute(sql`UPDATE job_locks SET locked_until = 0, lock_token = NULL WHERE name = ${name} AND lock_token = ${token}`);
  }
}
/** A daily job is due once per UTC day, at or after its hour. */
export function isDue(
  job: JobDefinition,
  lastRun: number,
  now: number
): boolean {
  if (job.schedule.kind === "interval") {
    return now - lastRun >= job.schedule.everyMs;
  }
  const d = new Date(now);
  const boundary = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    job.schedule.hourUTC
  );
  return now >= boundary && lastRun < boundary;
}

export type RunOutcome = "ran" | "skipped_locked" | "failed" | "no_database";

/** Run one job under its lock. Used by the tick and by manual triggers. */
export async function runJob(name: string): Promise<RunOutcome> {
  const job = findJob(name);
  if (!job) throw new Error(`Unknown job: ${name}`);
  const db = await getDb();
  if (!db) return "no_database";
  await ensureLockTable(db);
  const now = Date.now();
  const token = randomUUID();
  if (!(await acquireLock(db, name, now, token))) return "skipped_locked";
  let heartbeatInFlight = false;
  const heartbeat = setInterval(() => {
    if (heartbeatInFlight) return;
    heartbeatInFlight = true;
    void renewLock(db, name, token)
      .then(owned => {
        if (!owned) {
          console.error("[Dispatcher] job lease ownership lost", { name });
          clearInterval(heartbeat);
        }
      })
      .catch(err => console.error("[Dispatcher] job lease renewal failed", { name, error: err instanceof Error ? err.message : "unknown error" }))
      .finally(() => { heartbeatInFlight = false; });
  }, LOCK_HEARTBEAT_MS);
  try {
    await job.run();
    await releaseLock(db, name, token, true, Date.now());
    console.warn("[Dispatcher] job completed", { name });
    return "ran";
  } catch (err) {
    await releaseLock(db, name, token, false, Date.now());
    console.error("[Dispatcher] job failed; will retry on next tick", { name, error: err instanceof Error ? err.message : "unknown error" });
    return "failed";
  } finally {
    clearInterval(heartbeat);
  }
}

/** Run every job whose schedule says it is due. Called every 10 minutes. */
export async function runDueJobs(
  now: number = Date.now()
): Promise<Record<string, RunOutcome | "not_due">> {
  const db = await getDb();
  if (!db) return { _all: "no_database" };
  await ensureLockTable(db);
  const results: Record<string, RunOutcome | "not_due"> = {};
  for (const job of JOBS) {
    const lastRun = await readLastRun(db, job.name);
    if (!isDue(job, lastRun, now)) {
      results[job.name] = "not_due";
      continue;
    }
    results[job.name] = await runJob(job.name);
  }
  return results;
}

function requireSchedulerSecret(req: Request, res: Response): boolean {
  const provided =
    (req.headers["x-scheduler-secret"] as string | undefined) ?? "";
  if (
    !verifyServiceSecret(
      provided,
      process.env.SCHEDULER_SECRET,
      "SCHEDULER_SECRET"
    )
  ) {
    res.status(401).json({ ok: false, error: "unauthorized" });
    return false;
  }
  return true;
}

/** Register the dispatcher routes. Each route requires x-scheduler-secret. */
export function registerJobRoutes(app: Express): void {
  const schedulerRateLimit = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: "rate limit exceeded" },
  });
  app.use("/api/internal/scheduler", schedulerRateLimit);

  app.post("/api/internal/scheduler/tick", async (req, res) => {
    if (!requireSchedulerSecret(req, res)) return;
    try {
      res.json({ ok: true, results: await runDueJobs() });
    } catch (err) {
      console.error("[Dispatcher] tick failed", err);
      res.status(500).json({ ok: false, error: "tick failed" });
    }
  });

  app.post("/api/internal/scheduler/jobs/:name", async (req, res) => {
    if (!requireSchedulerSecret(req, res)) return;
    const name = String(req.params.name);
    if (!findJob(name)) {
      res.status(404).json({ ok: false, error: "unknown job" });
      return;
    }
    try {
      res.json({ ok: true, name, outcome: await runJob(name) });
    } catch (err) {
      console.error("[Dispatcher] manual job run failed", {
        name,
        error: err instanceof Error ? err.message : "unknown error",
      });
      res.status(500).json({ ok: false, error: "job failed" });
    }
  });
}
