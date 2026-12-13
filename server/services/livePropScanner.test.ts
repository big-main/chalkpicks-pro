import { describe, expect, it } from "vitest";
import { evaluateLiveProps } from "./livePropScanner";
import { LiveStatsCoordinator } from "./liveStatsCoordinator";
import type {
  LiveGameState,
  LiveOddsProvider,
  LiveStatsProvider,
} from "./liveStatsTypes";

const game: LiveGameState = {
  eventId: "event-1",
  sport: "nba",
  homeTeam: "Home",
  awayTeam: "Away",
  status: "in_progress",
  period: 2,
  clockSeconds: 500,
  homeScore: 40,
  awayScore: 42,
  startTime: "2026-12-12T20:00:00.000Z",
  updatedAt: "2026-12-12T20:10:00.000Z",
  players: [],
};
const fresh = "2026-12-12T20:11:00.000Z";
const prop = (odds: number, side: "Over" | "Under" = "Over") => ({
  eventId: "event-1",
  sportsbook: side === "Over" ? "Target" : "Consensus",
  market: "player_points",
  playerName: "Player One",
  side,
  line: 20.5,
  americanOdds: odds,
  updatedAt: fresh,
});

describe("live prop evaluator", () => {
  it("returns PLAY only with an independent model probability and positive EV", () => {
    const result = evaluateLiveProps({
      games: [game],
      props: [prop(150), prop(-170, "Under")],
      now: Date.parse("2026-12-12T20:12:00.000Z"),
      independentModelProbability: p => (p.side === "Over" ? 0.55 : 0.45),
    });
    expect(result.find(item => item.sportsbook === "Target")?.triage).toBe(
      "PLAY"
    );
  });

  it("moves a positive quote to PASS when the independent model probability drops", () => {
    const result = evaluateLiveProps({
      games: [game],
      props: [prop(-120), prop(-110, "Under")],
      now: Date.parse("2026-12-12T20:12:00.000Z"),
      independentModelProbability: () => 0.45,
    });
    expect(result.find(item => item.sportsbook === "Target")?.triage).toBe(
      "PASS"
    );
  });

  it("keeps consensus-only movement at WATCH", () => {
    const result = evaluateLiveProps({
      games: [game],
      props: [prop(180), prop(-220, "Under")],
      now: Date.parse("2026-12-12T20:12:00.000Z"),
    });
    expect(result.find(item => item.sportsbook === "Target")?.triage).toBe(
      "WATCH"
    );
  });

  it("never promotes stale or suspended quotes to PLAY", () => {
    const stale = { ...prop(180), updatedAt: "2026-12-12T19:00:00.000Z" };
    const suspended = { ...prop(180), suspended: true };
    const result = evaluateLiveProps({
      games: [game],
      props: [stale, suspended],
      now: Date.parse("2026-12-12T20:12:00.000Z"),
      independentModelProbability: () => 0.6,
    });
    expect(result.every(item => item.triage !== "PLAY")).toBe(true);
  });
});

describe("live coordinator coalescing", () => {
  it("coalesces duplicate in-flight scans", async () => {
    let resolveGames!: (games: LiveGameState[]) => void;
    const gamesPromise = new Promise<LiveGameState[]>(resolve => {
      resolveGames = resolve;
    });
    const stats: LiveStatsProvider = { getLiveGames: () => gamesPromise };
    let calls = 0;
    const odds: LiveOddsProvider = {
      resolveEventIds: async () => [],
      getLiveProps: async () => {
        calls += 1;
        return [];
      },
    };
    const coordinator = new LiveStatsCoordinator(stats, odds, {
      now: () => Date.parse("2026-12-12T20:12:00.000Z"),
    });
    const first = coordinator.scan(true);
    const second = coordinator.scan(true);
    resolveGames([game]);
    await Promise.all([first, second]);
    expect(coordinator.getStatus().cacheHits).toBe(1);
    expect(calls).toBe(0);
  });
});
