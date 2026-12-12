import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearReadOnlySportsAdapterCache,
  getOddsApiEventOdds,
  getOddsApiEvents,
  getOddsApiSports,
} from "./services/readOnlySportsAdapters";

const event = {
  event_id: "evt-1",
  sport: "basketball",
  league: "NBA",
  start_time: 1790000000,
  home_team: "Home Team",
  away_team: "Away Team",
  event_state: "scheduled",
};

afterEach(() => {
  clearReadOnlySportsAdapterCache();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("read-only Odds API adapter", () => {
  it("does not make a network request when the server key is missing", async () => {
    vi.stubEnv("ODDS_API_KEY", "");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(getOddsApiSports()).resolves.toEqual({
      available: false,
      reason: "missing_key",
      message: "ODDS_API_KEY is not configured",
      data: [],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("uses X-API-Key server-side and normalizes paged events", async () => {
    vi.stubEnv("ODDS_API_KEY", "server-only-test-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [event], count: 1 }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getOddsApiEvents({ sport: "basketball", limit: 10 });
    expect(result.available).toBe(true);
    if (!result.available) return;
    expect(result.data).toEqual([event]);
    expect(result.meta.source).toBe("odds-api.net");
    expect(result.meta.commercialUse).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/events?sport=basketball&limit=10");
    expect(init.headers).toMatchObject({ "X-API-Key": "server-only-test-key" });
  });

  it("normalizes decimal snapshot prices into the shared American odds contract", async () => {
    vi.stubEnv("ODDS_API_KEY", "server-only-test-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        event_id: "evt-1",
        as_of_ts_ms: 1790000000000,
        ttl_seconds: 120,
        items: [
          {
            bookmaker: "Book One",
            market_key: "moneyline",
            selection_name: "Home Team",
            odds: 2.5,
            is_available: true,
          },
          {
            bookmaker: "Book One",
            market_key: "moneyline",
            selection_name: "Away Team",
            odds: 1.5,
            is_available: true,
          },
          {
            bookmaker: "Book One",
            market_key: "total",
            selection_name: "Over 220.5",
            line: "220.5",
            odds: 1.91,
            is_available: true,
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getOddsApiEventOdds(event);
    expect(result.available).toBe(true);
    if (!result.available) return;
    expect(result.data.bookmakers[0].markets).toEqual([
      expect.objectContaining({
        key: "h2h",
        outcomes: [
          expect.objectContaining({ name: "Home Team", price: 150 }),
          expect.objectContaining({ name: "Away Team", price: -200 }),
        ],
      }),
      expect.objectContaining({
        key: "totals",
        outcomes: [
          expect.objectContaining({ name: "Over 220.5", point: 220.5 }),
        ],
      }),
    ]);
    expect(result.meta.freshUntil).toBe("2026-09-21T14:15:20.000Z");
  });

  it("reuses a cached snapshot and returns a structured provider error", async () => {
    vi.stubEnv("ODDS_API_KEY", "server-only-test-key");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ items: [] }) })
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({}),
      });
    vi.stubGlobal("fetch", fetchMock);

    await getOddsApiEvents();
    await getOddsApiEvents();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    clearReadOnlySportsAdapterCache();
    const failed = await getOddsApiEvents();
    expect(failed).toMatchObject({
      available: false,
      reason: "request_failed",
    });
  });
});
