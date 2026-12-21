import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = (file: string) =>
  readFileSync(resolve(process.cwd(), file), "utf8");

describe("quant offline UX", () => {
  it("shares the user-facing offline notice across quant pages", () => {
    const notice = source("client/src/components/QuantOfflineNotice.tsx");
    expect(notice).toContain("Quant engine currently offline");
    expect(notice).toContain("No predictions are being fabricated");

    for (const page of [
      "client/src/pages/EloPowerRatings.tsx",
      "client/src/pages/Backtesting.tsx",
      "client/src/pages/MonteCarloSimulator.tsx",
    ]) {
      expect(source(page)).toContain("QuantOfflineNotice");
      expect(source(page)).toContain("quantOnline");
    }
  });

  it("disables quant-only controls while preserving safe fallbacks", () => {
    const elo = source("client/src/pages/EloPowerRatings.tsx");
    const backtesting = source("client/src/pages/Backtesting.tsx");
    const monteCarlo = source("client/src/pages/MonteCarloSimulator.tsx");

    expect(elo).toContain("disabled={!quantOnline}");
    expect(backtesting).toContain('value="flat"');
    expect(backtesting).toContain("value={effectiveStrategy}");
    expect(backtesting).toMatch(
      /Flat Betting is selected while the quant sidecar is\s+offline/
    );
    expect(backtesting).toContain("disabled={!quantOnline}");
    expect(monteCarlo).toContain(
      "No results are generated while it is offline."
    );
    expect(monteCarlo).toContain("disabled={!quantOnline || isPending}");
  });
});

describe("cloud sync safety contract", () => {
  it("keeps the retry surface admin-only and redacts command output", () => {
    const router = source("server/routers/admin.ts");
    const handler = source("server/handlers/cloudSyncHandler.ts");

    expect(router).toContain("cloudSyncStatus: adminProcedure");
    expect(router).toContain("retryCloudSync: adminProcedure");
    expect(router).toContain('CLOUD_SYNC_WORKER_ENABLED !== "true"');
    expect(router).toContain("dedicated worker is not connected");
    expect(handler).toContain("dedicated worker may be offline; retry shortly");
    expect(handler).not.toContain("output: output.slice(-500)");
    expect(handler).not.toContain("context: { url: req.url");
  });
});
