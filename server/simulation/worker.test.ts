import { describe, expect, it } from "vitest";
import { Rng, runSimulation, simulateCs2Map } from "./worker.js";
import type { SimulationRequest } from "./types.js";

describe("hierarchical sports simulation", () => {
  it("reproduces seeded generic sport simulations", () => {
    const request: SimulationRequest = {
      requestId: "nba-seeded",
      sport: "nba",
      trials: 2000,
      seed: 12345,
      players: [
        { playerId: "p1", teamId: "A", mean: 25, dispersionK: 18 },
        { playerId: "p2", teamId: "B", mean: 22, dispersionK: 16 },
      ],
      props: [
        { propId: "p1-over-24", playerId: "p1", market: "points", line: 24.5, side: "over", decimalOdds: 1.91 },
        { propId: "p1-under-24", playerId: "p1", market: "points", line: 24.5, side: "under", decimalOdds: 1.91 },
        { propId: "p2-over-21", playerId: "p2", market: "points", line: 21.5, side: "over" },
      ],
      slips: [{
        slipId: "two-leg",
        platform: "test",
        propIds: ["p1-over-24", "p2-over-21"],
        offeredMultiplier: 3,
      }],
    };
    const first = runSimulation(request);
    const second = runSimulation(request);
    expect(first.props).toEqual(second.props);
    expect(first.slips).toEqual(second.slips);
    expect(first.props[0].pOver + first.props[0].pUnder + first.props[0].pPush).toBeCloseTo(1, 10);
    expect(first.props[0].pOver + first.props[1].pUnder).toBeCloseTo(1, 10);
    expect(first.props[0].mean).toBeGreaterThan(0);
  });

  it("shares one sampled outcome across alternate lines for the same market and scope", () => {
    const result = runSimulation({
      requestId: "alternate-lines",
      sport: "nfl",
      trials: 1000,
      seed: 7,
      players: [{ playerId: "wr1", teamId: "A", mean: 5.5, dispersionK: 8 }],
      props: [
        { propId: "alt1", playerId: "wr1", market: "count", line: 4.5, side: "over" },
        { propId: "alt2", playerId: "wr1", market: "count", line: 5.5, side: "over" },
      ],
    });
    expect(result.props[0].mean).toBe(result.props[1].mean);
    expect(result.props[0].pOver).toBeGreaterThanOrEqual(result.props[1].pOver);
  });

  it("simulates MR12 regulation and MR3 overtime without impossible 25-27 round maps", () => {
    const rng = new Rng(20270101);
    const map = {
      mapNumber: 1, mapName: "Test Map", startingCtTeam: null,
      team0CtRoundWinProb: 0.5, team0TRoundWinProb: 0.5,
    } as const;
    for (let i = 0; i < 3000; i++) {
      const result = simulateCs2Map(rng, map);
      expect(result.rounds).toBeGreaterThanOrEqual(13);
      expect(result.rounds).not.toBeGreaterThan(100);
      if (result.rounds > 24) {
        expect(result.rounds).toBeGreaterThanOrEqual(28);
        expect([0, 1, 2]).toContain((result.rounds - 28) % 6);
      }
    }
  });

  it("rejects missing payout table cells rather than silently pricing them as losses", () => {
    expect(() => runSimulation({
      requestId: "bad-payout",
      sport: "nhl",
      trials: 100,
      players: [{ playerId: "g1", teamId: "A", mean: 2.5, dispersionK: 10 }],
      props: [{ propId: "saves", playerId: "g1", market: "saves", line: 2.5, side: "over" }],
      slips: [{
        slipId: "bad",
        platform: "test",
        propIds: ["saves"],
        offeredMultiplier: 2,
        payoutTableByActiveAndHits: { "1:1": 2 },
      }],
    })).toThrow(/payout table/i);
  });

  it("rejects unknown slip legs", () => {
    expect(() => runSimulation({
      requestId: "bad-leg",
      sport: "mlb",
      trials: 100,
      players: [{ playerId: "p", teamId: "A", mean: 1, dispersionK: null }],
      props: [{ propId: "k", playerId: "p", market: "strikeouts", line: 1.5, side: "over" }],
      slips: [{ slipId: "bad", platform: "test", propIds: ["missing"], offeredMultiplier: 2 }],
    })).toThrow(/unknown prop/i);
  });

  it("conditions CS2 player kills on MR12/MR3 map rounds and BO3 map appearance", () => {
    const players = Array.from({ length: 10 }, (_, i) => ({
      playerId: "cs2-" + i, teamId: i < 5 ? "A" : "B", mean: 0, dispersionK: 12,
    }));
    const cs2PlayerRates = Array.from({ length: 10 }, (_, i) => ({
      playerId: "cs2-" + i, teamIndex: (i < 5 ? 0 : 1) as 0 | 1,
      ctKpr: 0.75, tKpr: 0.70, killDispersionK: 12, hsRate: 0.52,
      ctApr: 0.12, tApr: 0.10, dpr: 0.68,
    }));
    const maps = [1, 2, 3].map(mapNumber => ({
      mapNumber, mapName: "Map " + mapNumber, startingCtTeam: null as 0 | 1 | null,
      team0CtRoundWinProb: 0.88, team0TRoundWinProb: 0.88,
    }));
    const result = runSimulation({
      requestId: "cs2-coupled", sport: "cs2", cs2Format: "BO3", trials: 3000, seed: 20270101,
      players, cs2PlayerRates, cs2Maps: maps,
      props: [
        { propId: "a0-map1-over", playerId: "cs2-0", market: "kills", line: 15.5, side: "over", cs2Scope: "map_1" },
        { propId: "a0-map1-under", playerId: "cs2-0", market: "kills", line: 15.5, side: "under", cs2Scope: "map_1" },
        { propId: "a0-series", playerId: "cs2-0", market: "kills", line: 35.5, side: "over", cs2Scope: "series" },
      ],
    });
    expect(result.cs2Maps).toHaveLength(3);
    expect(result.pSeriesReachesMap3).toBe(result.cs2Maps[2].pPlayed);
    expect(result.pSeriesReachesMap3!).toBeLessThan(0.1);
    expect(result.pTeam0SeriesWin!).toBeGreaterThan(0.8);
    expect(result.props[0].pOver + result.props[1].pUnder + result.props[0].pPush).toBeCloseTo(1, 10);
    expect(result.props[2].mean).toBeGreaterThan(result.props[0].mean);
    expect(result.cs2Maps[0].pPlayed).toBe(1);
    expect(result.cs2Maps[1].pPlayed).toBe(1);
  });

  it("rejects CS2 requests without a complete five-player-per-side roster", () => {
    expect(() => runSimulation({
      requestId: "cs2-incomplete", sport: "cs2", cs2Format: "BO1", trials: 100,
      players: [{ playerId: "only-one", teamId: "A", mean: 0, dispersionK: null }],
      cs2PlayerRates: [{ playerId: "only-one", teamIndex: 0, ctKpr: 0.7, tKpr: 0.7, killDispersionK: null, hsRate: 0.5 }],
      cs2Maps: [{ mapNumber: 1, mapName: "Dust2", startingCtTeam: 0, team0CtRoundWinProb: 0.5, team0TRoundWinProb: 0.5 }],
      props: [{ propId: "p", playerId: "only-one", market: "kills", line: 10.5, side: "over" }],
    })).toThrow(/10 confirmed starting players/i);
  });

});
