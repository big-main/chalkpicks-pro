import { describe, expect, it } from "vitest";
import { QUANT_CONFIG } from "../../shared/quantConfig";
import { priceCountProp, simulateCountProp } from "./quantMath";

const fresh = new Date().toISOString();

function input(overrides: Record<string, unknown> = {}) {
  return {
    mean: 8,
    dispersion: 10,
    line: 6.5,
    odds: 110,
    snapshotAt: fresh,
    playerAvailable: true,
    roleConfirmed: true,
    lineupConfirmed: true,
    depth: QUANT_CONFIG.minDepth,
    sport: "nba" as const,
    ...overrides,
  };
}

describe("deterministic quant math", () => {
  it("returns repeatable 10,000-trial negative-binomial results", () => {
    const first = simulateCountProp(8, 10, 6.5);
    const second = simulateCountProp(8, 10, 6.5);
    expect(first).toEqual(second);
    expect(first.nSims).toBe(10_000);
    expect(first.pOver + first.pUnder + first.pPush).toBeCloseTo(1, 10);
  });

  it("downgrades a positive edge to WATCH when a lineup gate is open", () => {
    const result = priceCountProp(input({ lineupConfirmed: false }));
    expect(result.tier).toBe("WATCH");
    expect(result.stakePctBankroll).toBe(0);
    expect(result.gates.open).toContain("lineup_not_confirmed");
  });

  it("passes stale snapshots instead of pricing them as executable", () => {
    const result = priceCountProp(
      input({ snapshotAt: new Date(Date.now() - 121_000).toISOString() })
    );
    expect(result.tier).toBe("WATCH");
    expect(result.gates.open).toContain("stale_market_snapshot");
  });

  it("requires the NHL starter and MLB environment gates", () => {
    const nhl = priceCountProp(
      input({ sport: "nhl", starterConfirmed: false })
    );
    expect(nhl.gates.open).toContain("starting_goalie_unconfirmed");
    const mlb = priceCountProp(
      input({ sport: "mlb", weatherConfirmed: false, umpireConfirmed: false })
    );
    expect(mlb.gates.open).toEqual(
      expect.arrayContaining(["weather_unconfirmed", "umpire_unconfirmed"])
    );
  });

  it("never recommends a stake when EV is below the configured prop threshold", () => {
    const result = priceCountProp(input({ mean: 1, line: 20, odds: -500 }));
    expect(result.tier).toBe("PASS");
    expect(result.evPct).toBeLessThan(QUANT_CONFIG.minEvPct.prop);
    expect(result.stakePctBankroll).toBe(0);
  });
});
