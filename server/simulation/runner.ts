import { Worker } from "node:worker_threads";
import type { SimulationRequest, SimulationResponse } from "./types.js";

const JOB_TIMEOUT_MS = 20_000;
const MAX_QUEUE_LENGTH = 20;

type Reply =
  | { ok: true; requestId: string; result: SimulationResponse }
  | { ok: false; requestId: string; error: string };

interface Job {
  request: SimulationRequest;
  resolve: (result: SimulationResponse) => void;
  reject: (error: Error) => void;
  timer?: NodeJS.Timeout;
}

export class SimulationWorkerRunner {
  private worker: Worker | null = null;
  private active: Job | null = null;
  private queue: Job[] = [];
  private stopping = false;

  private createWorker(): Worker {
    const development = process.env.NODE_ENV !== "production";
    const workerUrl = new URL(development ? "./worker.ts" : "./simulation/worker.js", import.meta.url);
    const worker = new Worker(workerUrl, {
      ...(development ? { execArgv: ["--import", "tsx"] } : {}),
      resourceLimits: { maxOldGenerationSizeMb: 96, maxYoungGenerationSizeMb: 16, stackSizeMb: 4 },
    });

    worker.on("message", (reply: Reply) => {
      const job = this.active;
      if (!job || this.worker !== worker || reply.requestId !== job.request.requestId) return;
      clearTimeout(job.timer);
      this.active = null;
      if (reply.ok) job.resolve(reply.result);
      else job.reject(new Error(`Simulation worker: ${reply.error}`));
      this.pump();
    });
    worker.on("error", error => this.failWorker(worker, error));
    worker.on("exit", code => {
      if (this.worker !== worker) return;
      this.worker = null;
      if (this.active) this.failActive(new Error(`Simulation worker exited with code ${code}`));
      this.pump();
    });
    return worker;
  }

  private failActive(error: Error): void {
    const job = this.active;
    if (!job) return;
    clearTimeout(job.timer);
    this.active = null;
    job.reject(error);
  }

  private failWorker(worker: Worker, error: Error): void {
    if (this.worker !== worker) return;
    this.worker = null;
    this.failActive(error);
    void worker.terminate().catch(() => undefined);
    this.pump();
  }

  private pump(): void {
    if (this.stopping || this.active || this.queue.length === 0) return;
    const job = this.queue.shift()!;
    this.active = job;
    try {
      const worker = this.worker ?? this.createWorker();
      this.worker = worker;
      job.timer = setTimeout(() => {
        if (this.active !== job || this.worker !== worker) return;
        this.worker = null;
        this.failActive(new Error(`Simulation timed out after ${JOB_TIMEOUT_MS}ms`));
        void worker.terminate().finally(() => this.pump());
      }, JOB_TIMEOUT_MS);
      worker.postMessage(job.request);
    } catch (error) {
      this.failActive(error instanceof Error ? error : new Error(String(error)));
      this.pump();
    }
  }

  run(request: SimulationRequest): Promise<SimulationResponse> {
    if (this.stopping) return Promise.reject(new Error("Simulation runner is shutting down"));
    if (this.queue.length >= MAX_QUEUE_LENGTH) return Promise.reject(new Error("Simulation queue is full; retry shortly"));
    if (this.active?.request.requestId === request.requestId || this.queue.some(j => j.request.requestId === request.requestId))
      return Promise.reject(new Error("requestId is already queued or running"));
    return new Promise((resolve, reject) => {
      this.queue.push({ request, resolve, reject });
      this.pump();
    });
  }

  async shutdown(): Promise<void> {
    this.stopping = true;
    for (const job of this.queue.splice(0)) job.reject(new Error("Simulation runner shutting down"));
    this.failActive(new Error("Simulation runner shutting down"));
    const worker = this.worker;
    this.worker = null;
    if (worker) await worker.terminate();
  }
}

export const simulationWorkerRunner = new SimulationWorkerRunner();
