import type {
  LiveGameState,
  LiveOddsProvider,
  LivePropMarket,
  LiveScanResult,
  LiveStatsProvider,
  QuotaSnapshot,
} from "./liveStatsTypes";

export const DEFAULT_LIVE_MARKETS = [
  "player_points",
  "player_rebounds",
  "player_assists",
] as const;

export type LiveCoordinatorOptions = {
  statsMaxAgeSeconds?: number;
  oddsMaxAgeSeconds?: number;
  minPollIntervalSeconds?: number;
  markets?: string[];
  now?: () => number;
};

const isoNow = () => new Date().toISOString();

export function isFresh(
  updatedAt: string,
  maxAgeSeconds: number,
  nowMs = Date.now()
): boolean {
  const timestamp = Date.parse(updatedAt);
  return (
    Number.isFinite(timestamp) &&
    timestamp <= nowMs &&
    nowMs - timestamp <= maxAgeSeconds * 1000
  );
}

function isLiveGame(
  game: LiveGameState,
  maxAgeSeconds: number,
  nowMs: number
): boolean {
  return (
    game.status === "in_progress" &&
    isFresh(game.updatedAt, maxAgeSeconds, nowMs)
  );
}

function isFreshProp(
  prop: LivePropMarket,
  maxAgeSeconds: number,
  nowMs: number
): boolean {
  return !prop.suspended && isFresh(prop.updatedAt, maxAgeSeconds, nowMs);
}

export class LiveStatsCoordinator {
  private readonly statsMaxAgeSeconds: number;
  private readonly oddsMaxAgeSeconds: number;
  private readonly minPollIntervalMs: number;
  private readonly markets: string[];
  private readonly now: () => number;
  private lastPollAt = 0;
  private inFlight: Promise<LiveScanResult> | null = null;
  private lastResult: LiveScanResult | null = null;

  constructor(
    private readonly stats: LiveStatsProvider,
    private readonly odds: LiveOddsProvider,
    options: LiveCoordinatorOptions = {}
  ) {
    this.statsMaxAgeSeconds = options.statsMaxAgeSeconds ?? 60;
    this.oddsMaxAgeSeconds = options.oddsMaxAgeSeconds ?? 120;
    this.minPollIntervalMs = (options.minPollIntervalSeconds ?? 30) * 1000;
    this.markets = options.markets ?? [...DEFAULT_LIVE_MARKETS];
    this.now = options.now ?? Date.now;
  }

  async scan(force = false): Promise<LiveScanResult> {
    const nowMs = this.now();
    if (
      !force &&
      this.lastResult &&
      nowMs - this.lastPollAt < this.minPollIntervalMs
    ) {
      return this.lastResult;
    }
    if (this.inFlight) return this.inFlight;

    this.inFlight = this.poll(nowMs).finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  getQuotaSnapshot(): QuotaSnapshot | undefined {
    return this.odds.getQuotaSnapshot?.();
  }

  private async poll(nowMs: number): Promise<LiveScanResult> {
    const retrievedAt = isoNow();
    const sourceGames = await this.stats.getLiveGames();
    const games = sourceGames.filter(game =>
      isLiveGame(game, this.statsMaxAgeSeconds, nowMs)
    );
    const eventIds = games.map(game => game.eventId);
    const sourceProps = eventIds.length
      ? await this.odds.getLiveProps({ eventIds, markets: this.markets })
      : [];
    const props = sourceProps.filter(
      prop =>
        eventIds.includes(prop.eventId) &&
        isFreshProp(prop, this.oddsMaxAgeSeconds, nowMs)
    );
    const excludedEventIds = sourceGames
      .filter(game => !eventIds.includes(game.eventId))
      .map(game => game.eventId);
    const result: LiveScanResult = {
      retrievedAt,
      games,
      props,
      excludedEventIds,
      quota: this.getQuotaSnapshot(),
    };
    this.lastPollAt = nowMs;
    this.lastResult = result;
    return result;
  }
}
