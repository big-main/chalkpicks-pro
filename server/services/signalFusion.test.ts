import { describe, expect, it, vi } from "vitest";

const { ev, arb, lowHold, scan } = vi.hoisted(() => ({
  ev: vi.fn(),
  arb: vi.fn(),
  lowHold: vi.fn(),
  scan: vi.fn(),
}));

vi.mock("./dataService", () => ({
  fetchSharpEVOpportunities: ev,
  fetchSharpArbOpportunities: arb,
  fetchSharpLowHoldLines: lowHold,
}));
vi.mock("./liveStatsRuntime", () => ({
  getLiveStatsRuntime: () => ({ scan }),
}));

import { getSignalFusionBoard } from "./signalFusion";

describe("signal fusion board", () => {
  it("preserves partial failures and never fabricates a positive signal", async () => {
    ev.mockRejectedValueOnce(new Error("provider down"));
    arb.mockResolvedValueOnce([]);
    lowHold.mockResolvedValueOnce([]);
    scan.mockRejectedValueOnce(new Error("coordinator unavailable"));

    const result = await getSignalFusionBoard({
      liveOnly: false,
      markets: ["player_points"],
      limit: 10,
    });

    expect(result.diagnostics.partial).toBe(true);
    expect(result.diagnostics.errors).toEqual(
      expect.arrayContaining(["ev unavailable", "live_props unavailable"])
    );
    expect(result.signals).toHaveLength(0);
  });

  it("marks stale Sharp observations as insufficient data", async () => {
    ev.mockResolvedValueOnce([
      {
        id: "stale-1",
        eventName: "Away at Home",
        league: "nba",
        leagueLabel: "NBA",
        homeTeam: "Home",
        awayTeam: "Away",
        selection: "Away",
        sportsbook: "Book",
        oddsAmerican: 100,
        oddsDecimal: 2,
        evPercentage: 12,
        kellyPercent: 1,
        fairProbability: 0.55,
        confidence: 0.8,
        isLive: false,
        isPlayerProp: false,
        marketType: "moneyline",
        line: null,
        detectedAt: "2020-01-01T00:00:00.000Z",
        arbAvailable: false,
        arbProfit: 0,
      },
    ]);
    arb.mockResolvedValueOnce([]);
    lowHold.mockResolvedValueOnce([]);
    scan.mockResolvedValueOnce({
      games: [],
      props: [],
      excludedEventIds: [],
      retrievedAt: new Date().toISOString(),
    });

    const result = await getSignalFusionBoard({
      liveOnly: false,
      markets: ["player_points"],
      limit: 10,
    });
    expect(result.signals[0]?.overallStatus).toBe("insufficient_data");
    expect(result.signals[0]?.signals[0]?.status).toBe("unavailable");
  });
});
