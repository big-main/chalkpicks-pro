import { describe, expect, it, vi } from "vitest";
import { isFresh, LiveStatsCoordinator } from "./liveStatsCoordinator";
import type {
  LiveGameState,
  LiveOddsProvider,
  LivePropMarket,
  LiveStatsProvider,
} from "./liveStatsTypes";

const nowMs = Date.parse("2026-12-12T02:00:00.000Z");
const freshAt = new Date(nowMs - 5_000).toISOString();
const staleAt = new Date(nowMs - 130_000).toISOString();

function game(overrides: Partial<LiveGameState> = {}): LiveGameState {
  return {
    eventId: "nba-1",
    sport: "nba",
    homeTeam: "Boston Celtics",
    awayTeam: "San Antonio Spurs",
    status: "in_progress",
    period: 2,
    clockSeconds: 420,
    homeScore: 55,
    awayScore: 52,
    startTime: new Date(nowMs - 3_600_000).toISOString(),
    updatedAt: freshAt,
    players: [],
    ...overrides,
  };
}

describe("live stats coordinator", () => {
  it("accepts only timestamps within the configured freshness window", () => {
    expect(isFresh(freshAt, 60, nowMs)).toBe(true);
    expect(isFresh(staleAt, 120, nowMs)).toBe(false);
    expect(isFresh(new Date(nowMs + 1_000).toISOString(), 120, nowMs)).toBe(
      false
    );
  });

  it("filters stale and suspended props and requests only live event ids", async () => {
    const stats: LiveStatsProvider = {
      getLiveGames: vi.fn(async () => [
        game(),
        game({ eventId: "nba-stale", updatedAt: staleAt }),
        game({ eventId: "nba-final", status: "final" }),
      ]),
    };
    const odds: LiveOddsProvider = {
      getLiveProps: vi.fn(async ({ eventIds }): Promise<LivePropMarket[]> => [
        {
          eventId: eventIds[0],
          sportsbook: "Book A",
          market: "player_points",
          playerName: "Jayson Tatum",
          side: "Over",
          line: 24.5,
          americanOdds: -110,
          updatedAt: freshAt,
        },
        {
          eventId: eventIds[0],
          sportsbook: "Book B",
          market: "player_points",
          playerName: "Jayson Tatum",
          side: "Under",
          line: 24.5,
          americanOdds: -110,
          updatedAt: staleAt,
        },
        {
          eventId: eventIds[0],
          sportsbook: "Book C",
          market: "player_points",
          playerName: "Jayson Tatum",
          side: "Over",
          line: 24.5,
          americanOdds: -105,
          updatedAt: freshAt,
          suspended: true,
        },
      ]),
    };

    const coordinator = new LiveStatsCoordinator(stats, odds, {
      now: () => nowMs,
      statsMaxAgeSeconds: 60,
      oddsMaxAgeSeconds: 120,
    });
    const result = await coordinator.scan(true);

    expect(odds.getLiveProps).toHaveBeenCalledWith({
      eventIds: ["nba-1"],
      markets: ["player_points", "player_rebounds", "player_assists"],
    });
    expect(result.games).toHaveLength(1);
    expect(result.props).toHaveLength(1);
    expect(result.props[0]?.sportsbook).toBe("Book A");
    expect(result.excludedEventIds).toEqual(["nba-stale", "nba-final"]);
  });

  it("reuses the cached result inside the minimum poll interval", async () => {
    const stats: LiveStatsProvider = {
      getLiveGames: vi.fn(async () => [game()]),
    };
    const odds: LiveOddsProvider = {
      getLiveProps: vi.fn(async () => []),
    };
    const coordinator = new LiveStatsCoordinator(stats, odds, {
      now: () => nowMs,
      minPollIntervalSeconds: 30,
    });

    const first = await coordinator.scan(true);
    const second = await coordinator.scan();

    expect(second).toBe(first);
    expect(stats.getLiveGames).toHaveBeenCalledTimes(1);
    expect(odds.getLiveProps).toHaveBeenCalledTimes(1);
  });
});
