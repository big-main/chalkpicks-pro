import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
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

describe("retired Manus cloud-computer sync", () => {
  it("removes the obsolete SSH mirror sync from the app and admin UI", () => {
    expect(
      existsSync(resolve(process.cwd(), "server/handlers/cloudSyncHandler.ts"))
    ).toBe(false);
    const router = source("server/routers/admin.ts");
    expect(router).not.toContain("cloudSyncStatus");
    expect(router).not.toContain("retryCloudSync");
    const app = source("server/_core/app.ts");
    expect(app).not.toContain("/api/scheduled/cloud-sync");
    const panel = source("client/src/pages/AdminPanel.tsx");
    expect(panel).not.toContain("Cloud Computer Sync");
  });
});
