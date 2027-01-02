import { describe, expect, it } from "vitest";
import { projectSportMarkets } from "./sport-projections.js";

const sourceAsOf = "2026-12-31T12:00:00.000Z";

describe("sport-specific exposure projections", () => {
  it("projects basketball markets from minutes using each market's own rate", () => {
    const result = projectSportMarkets({
      sport: "nba",
      playerId: "nba-1",
      teamId: "LAL",
      minutes: 34,
      rates: {
        points: { ratePerExposure: 0.82, exposureUnit: "minutes", effectiveSampleSize: 500, sourceAsOf },
        rebounds: { ratePerExposure: 0.24, exposureUnit: "minutes", effectiveSampleSize: 420, sourceAsOf },
        threes: { ratePerExposure: 0.11, exposureUnit: "minutes", effectiveSampleSize: 300, sourceAsOf },
      },
    });
    expect(result.map(x => x.mean)).toEqual([27.88, 8.16, 3.74]);
    expect(result.map(x => x.market)).toEqual(["points", "rebounds", "threes"]);
  });

  it("uses distinct football exposure denominators for routes, targets and attempts", () => {
    const result = projectSportMarkets({
      sport: "nfl",
      playerId: "wr-1",
      teamId: "KC",
      snaps: 62,
      routes: 38,
      targets: 9,
      passAttempts: 0,
      rushAttempts: 0,
      rates: {
        count: { ratePerExposure: 0.18, exposureUnit: "routes", effectiveSampleSize: 210, sourceAsOf },
        receptions: { ratePerExposure: 0.72, exposureUnit: "targets", effectiveSampleSize: 160, sourceAsOf },
      } as never,
    });
    expect(result[0].mean).toBeCloseTo(6.84);
    expect(result[1].mean).toBeCloseTo(6.48);
  });

  it("applies bounded, explicit context multipliers", () => {
    const result = projectSportMarkets({
      sport: "nhl",
      playerId: "nhl-1",
      teamId: "BOS",
      timeOnIceMinutes: 20,
      adjustments: { role: 1.1, opponent: 0.95 },
      rates: {
        shots: { ratePerExposure: 0.16, exposureUnit: "time_on_ice_minutes", effectiveSampleSize: 180, sourceAsOf },
      },
    });
    expect(result[0].mean).toBeCloseTo(3.344);
  });

  it("supports baseball plate-appearance exposure and rejects mismatched units", () => {
    const result = projectSportMarkets({
      sport: "mlb",
      playerId: "mlb-1",
      teamId: "NYY",
      plateAppearances: 4.2,
      rates: {
        strikeouts: { ratePerExposure: 0.25, exposureUnit: "plate_appearances", effectiveSampleSize: 350, sourceAsOf },
      },
    });
    expect(result[0].mean).toBeCloseTo(1.05);
    expect(() => projectSportMarkets({
      sport: "mlb",
      playerId: "mlb-2",
      teamId: "NYY",
      plateAppearances: 4,
      rates: {
        points: { ratePerExposure: 0.2, exposureUnit: "minutes", effectiveSampleSize: 100, sourceAsOf },
      },
    })).toThrow(/only valid for basketball/i);
  });

  it("rejects stale-shaped invalid inputs, future timestamps and unsafe adjustments", () => {
    expect(() => projectSportMarkets({
      sport: "ncaab", playerId: "p", teamId: "T", minutes: 30,
      rates: { points: { ratePerExposure: 1, exposureUnit: "minutes", effectiveSampleSize: 100, sourceAsOf: "not-a-date" } },
    })).toThrow(/sourceAsOf/i);
    expect(() => projectSportMarkets({
      sport: "ncaaf", playerId: "p", teamId: "T", snaps: 50,
      adjustments: { pace: 3 },
      rates: { count: { ratePerExposure: 0.1, exposureUnit: "snaps", effectiveSampleSize: 100, sourceAsOf } },
    })).toThrow(/adjustment pace/i);
  });
});
