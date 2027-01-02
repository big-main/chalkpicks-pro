import { describe, expect, it } from "vitest";
import { computeShrunkPlayerRates, shrinkRate } from "./bayesian-rates.js";
import type { PlayerRateWindows, RatePrior } from "./bayesian-rates.js";

const prior: RatePrior = { ctKpr: 0.70, tKpr: 0.66, ctApr: 0.11, tApr: 0.10, dpr: 0.68, hsRate: 0.50 };

describe("overlap-aware Bayesian player-rate shrinkage", () => {
  it("uses one recent window and subtracts it from the six-month aggregate", () => {
    const windows: PlayerRateWindows = {
      L5: { ctKills: { events: 20, exposure: 25, maps: 5 } },
      L10: { ctKills: { events: 37, exposure: 50, maps: 10 } },
      L20: { ctKills: { events: 70, exposure: 100, maps: 20 } },
      d90: { ctKills: { events: 140, exposure: 200, maps: 40 } },
      d180: { ctKills: { events: 300, exposure: 400, maps: 80 } },
    };
    const result = shrinkRate(windows, "ctKills", prior.ctKpr, { priorStrengthExposure: 100 });
    expect(result.sourceWindow).toBe("L20");
    expect(result.rawRecent).toBeCloseTo(0.70, 10);
    expect(result.effectiveExposure).toBe(100);
    // The d180 remainder is 230/300, blended with the role prior and recent L20.
    expect(result.mean).toBeGreaterThan(0.70);
    expect(result.mean).toBeLessThan(0.80);
  });

  it("falls back to the 90-day window when L20 has fewer than eight maps", () => {
    const windows: PlayerRateWindows = {
      L20: { tKills: { events: 10, exposure: 20, maps: 5 } },
      d90: { tKills: { events: 90, exposure: 120, maps: 24 } },
      d180: { tKills: { events: 180, exposure: 260, maps: 52 } },
    };
    const result = shrinkRate(windows, "tKills", prior.tKpr);
    expect(result.sourceWindow).toBe("d90");
    expect(result.rawRecent).toBeCloseTo(0.75, 10);
  });

  it("computes side-specific KPR/APR, DPR and bounded headshot share", () => {
    const windows: PlayerRateWindows = {
      L20: {
        ctKills: { events: 70, exposure: 100, maps: 20 },
        tKills: { events: 65, exposure: 100, maps: 20 },
        ctAssists: { events: 12, exposure: 100, maps: 20 },
        tAssists: { events: 10, exposure: 100, maps: 20 },
        deaths: { events: 140, exposure: 200, maps: 20 },
        headshots: { events: 72, exposure: 135, maps: 20 },
      },
      d180: {
        ctKills: { events: 250, exposure: 350, maps: 70 },
        tKills: { events: 230, exposure: 350, maps: 70 },
        ctAssists: { events: 42, exposure: 350, maps: 70 },
        tAssists: { events: 38, exposure: 350, maps: 70 },
        deaths: { events: 500, exposure: 700, maps: 70 },
        headshots: { events: 260, exposure: 480, maps: 70 },
      },
    };
    const result = computeShrunkPlayerRates(windows, prior);
    expect(result.ctKpr).toBeGreaterThan(0);
    expect(result.tKpr).toBeGreaterThan(0);
    expect(result.ctApr).toBeGreaterThan(0);
    expect(result.tApr).toBeGreaterThan(0);
    expect(result.dpr).toBeGreaterThan(0);
    expect(result.hsRate).toBeGreaterThan(0);
    expect(result.hsRate).toBeLessThan(1);
    expect(result.uncertainty.hsRate.variance).toBeGreaterThan(0);
  });

  it("rejects invalid observation data", () => {
    expect(() => shrinkRate({
      L20: { ctKills: { events: -1, exposure: 100, maps: 20 } },
    }, "ctKills", 0.7)).toThrow(/invalid rate observation/i);
  });
});
