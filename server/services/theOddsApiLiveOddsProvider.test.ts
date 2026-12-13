import { describe, expect, it, vi } from "vitest";
import { TheOddsApiLiveOddsProvider } from "./theOddsApiLiveOddsProvider";
import type { LiveGameState } from "./liveStatsTypes";

const game: LiveGameState = {
  eventId: "bld-1",
  sport: "nba",
  homeTeam: "Los Angeles Lakers",
  awayTeam: "Boston Celtics",
  status: "in_progress",
  period: 2,
  clockSeconds: 400,
  homeScore: 50,
  awayScore: 48,
  startTime: "2026-12-12T20:00:00.000Z",
  updatedAt: "2026-12-12T20:10:00.000Z",
  players: [],
};

function response(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {}
) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { "content-type": "application/json", ...(init.headers ?? {}) },
  });
}

describe("The Odds API live adapter", () => {
  it("maps exact teams and bounded start time to the provider event id", async () => {
    const fetchImpl = vi.fn(async () =>
      response([
        {
          id: "odds-1",
          home_team: "Los Angeles Lakers",
          away_team: "Boston Celtics",
          commence_time: game.startTime,
        },
      ])
    );
    const provider = new TheOddsApiLiveOddsProvider({
      apiKey: "fixture",
      fetchImpl,
    });
    await expect(provider.resolveEventIds([game])).resolves.toEqual([
      { sourceEventId: "bld-1", providerEventId: "odds-1" },
    ]);
    expect(fetchImpl).toHaveBeenCalledWith(
      expect.stringContaining("/sports/basketball_nba/events?"),
      expect.anything()
    );
  });

  it("requests only the selected event and markets and normalizes market freshness", async () => {
    const fetchImpl = vi.fn(async () =>
      response(
        {
          id: "odds-1",
          bookmakers: [
            {
              title: "FixtureBook",
              markets: [
                {
                  key: "player_points",
                  last_update: "2026-12-12T20:11:00.000Z",
                  outcomes: [
                    {
                      name: "Over",
                      description: "Jayson Tatum",
                      point: 25.5,
                      price: -110,
                    },
                    {
                      name: "Under",
                      description: "Jayson Tatum",
                      point: 25.5,
                      price: 100,
                    },
                    { name: "Over", description: "Bad", point: 0, price: 0 },
                  ],
                },
              ],
            },
          ],
        },
        {
          headers: {
            "x-requests-remaining": "97",
            "x-requests-used": "3",
            "x-requests-last": "1",
          },
        }
      )
    );
    const provider = new TheOddsApiLiveOddsProvider({
      apiKey: "fixture",
      fetchImpl,
    });
    await expect(
      provider.getLiveProps({
        eventIds: ["odds-1"],
        markets: ["player_points"],
      })
    ).resolves.toHaveLength(2);
    const requestedUrl = String((fetchImpl.mock.calls as unknown[][])[0]?.[0]);
    expect(requestedUrl).toContain("/events/odds-1/odds?");
    expect(requestedUrl).toContain("markets=player_points");
    expect(provider.getQuotaSnapshot()).toMatchObject({
      remaining: 97,
      used: 3,
      lastCost: 1,
    });
  });

  it("honors Retry-After and blocks calls during the backoff window", async () => {
    let now = 1_000;
    const fetchImpl = vi.fn(async () =>
      response({}, { status: 429, headers: { "retry-after": "10" } })
    );
    const provider = new TheOddsApiLiveOddsProvider({
      apiKey: "fixture",
      fetchImpl,
      now: () => now,
    });
    await expect(
      provider.getLiveProps({
        eventIds: ["odds-1"],
        markets: ["player_points"],
      })
    ).rejects.toThrow("HTTP 429");
    await expect(
      provider.getLiveProps({
        eventIds: ["odds-1"],
        markets: ["player_points"],
      })
    ).rejects.toThrow("retry window");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    now += 10_001;
    await expect(
      provider.getLiveProps({
        eventIds: ["odds-1"],
        markets: ["player_points"],
      })
    ).rejects.toThrow("HTTP 429");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("stops new upstream calls after a zero quota response", async () => {
    const fetchImpl = vi.fn(async () =>
      response([], { headers: { "x-requests-remaining": "0" } })
    );
    const provider = new TheOddsApiLiveOddsProvider({
      apiKey: "fixture",
      fetchImpl,
    });
    await expect(provider.resolveEventIds([game])).resolves.toEqual([]);
    await expect(
      provider.getLiveProps({
        eventIds: ["odds-1"],
        markets: ["player_points"],
      })
    ).rejects.toThrow("quota is exhausted");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
