import type {
  LiveCoordinatorStatus,
  LiveEventIdMapping,
  LiveGameState,
  LiveOddsProvider,
  LivePropMarket,
  LiveScanResult,
  LiveStatsProvider,
  ProviderMetrics,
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

function isoAt(nowMs: number): string {
  return new Date(nowMs).toISOString();
}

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

function defaultMetrics(provider: string): ProviderMetrics {
  return {
    provider,
    configured: false,
    status: "missing_configuration",
    requestCount: 0,
    successCount: 0,
    errorCount: 0,
    rateLimitCount: 0,
  };
}

function providerMetrics(
  provider: { getMetrics?: () => ProviderMetrics },
  fallbackName: string
): ProviderMetrics {
  return provider.getMetrics?.() ?? defaultMetrics(fallbackName);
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
  private cacheHits = 0;
  private cacheMisses = 0;
  private pollCount = 0;
  private lastError: string | undefined;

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

  async scan(force = false, markets = this.markets): Promise<LiveScanResult> {
    const nowMs = this.now();
    if (
      !force &&
      this.lastResult &&
      nowMs - this.lastPollAt < this.minPollIntervalMs
    ) {
      this.cacheHits += 1;
      return this.lastResult;
    }
    if (this.inFlight) {
      this.cacheHits += 1;
      return this.inFlight;
    }

    this.cacheMisses += 1;
    this.inFlight = this.poll(nowMs, markets).finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  getQuotaSnapshot(): QuotaSnapshot | undefined {
    return this.odds.getQuotaSnapshot?.();
  }

  getStatus(): LiveCoordinatorStatus {
    const nowMs = this.now();
    const result = this.lastResult;
    const diagnostics = result?.diagnostics;
    const statsProvider = providerMetrics(this.stats, "stats");
    const oddsProvider = providerMetrics(this.odds, "odds");
    const hasProviderError =
      statsProvider.status === "missing_configuration" ||
      oddsProvider.status === "missing_configuration" ||
      statsProvider.status === "error" ||
      statsProvider.status === "rate_limited" ||
      oddsProvider.status === "error" ||
      oddsProvider.status === "rate_limited" ||
      oddsProvider.status === "quota_exhausted";
    const hasLastError = Boolean(
      this.lastError || diagnostics?.statsError || diagnostics?.oddsError
    );

    return {
      status:
        hasLastError || hasProviderError
          ? result
            ? "degraded"
            : "error"
          : result
            ? "ready"
            : "idle",
      retrievedAt: result?.retrievedAt,
      lastPollAt: this.lastPollAt ? isoAt(this.lastPollAt) : undefined,
      nextPollAt: this.lastPollAt
        ? isoAt(this.lastPollAt + this.minPollIntervalMs)
        : undefined,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      inFlight: this.inFlight !== null,
      pollCount: this.pollCount,
      freshGameCount: result?.games.length ?? 0,
      freshPropCount: result?.props.length ?? 0,
      excludedEventCount: result?.excludedEventIds.length ?? 0,
      configuredMarkets: [...this.markets],
      statsProvider,
      oddsProvider,
      quota: result?.quota ?? this.getQuotaSnapshot(),
      lastError:
        this.lastError ?? diagnostics?.statsError ?? diagnostics?.oddsError,
    };
  }

  private async poll(
    nowMs: number,
    markets: string[]
  ): Promise<LiveScanResult> {
    this.lastPollAt = nowMs;
    this.pollCount += 1;
    this.lastError = undefined;
    const retrievedAt = isoAt(nowMs);
    let sourceGames: LiveGameState[] = [];
    let statsError: string | undefined;
    let oddsError: string | undefined;

    try {
      sourceGames = await this.stats.getLiveGames();
    } catch (error) {
      statsError =
        error instanceof Error ? error.message : "Stats provider failed";
      this.lastError = statsError;
    }

    const games = sourceGames.filter(game =>
      isLiveGame(game, this.statsMaxAgeSeconds, nowMs)
    );
    const mappings = await this.getMappings(games, message => {
      oddsError = message;
      this.lastError = message;
    });
    const providerEventIds = mappings.map(mapping => mapping.providerEventId);
    const providerToSource = new Map(
      mappings.map(mapping => [mapping.providerEventId, mapping.sourceEventId])
    );

    let sourceProps: LivePropMarket[] = [];
    if (providerEventIds.length > 0 && !statsError && !oddsError) {
      try {
        sourceProps = await this.odds.getLiveProps({
          eventIds: providerEventIds,
          markets,
        });
      } catch (error) {
        oddsError =
          error instanceof Error ? error.message : "Odds provider failed";
        this.lastError = oddsError;
      }
    }

    const props = sourceProps
      .filter(
        prop =>
          providerEventIds.includes(prop.eventId) &&
          isFreshProp(prop, this.oddsMaxAgeSeconds, nowMs)
      )
      .map(prop => ({
        ...prop,
        eventId: providerToSource.get(prop.eventId) ?? prop.eventId,
      }));

    const sourceGameIds = new Set(sourceGames.map(game => game.eventId));
    const includedGameIds = new Set(games.map(game => game.eventId));
    const excludedEventIds = [...sourceGameIds].filter(
      eventId => !includedGameIds.has(eventId)
    );
    const result: LiveScanResult = {
      retrievedAt,
      games,
      props,
      excludedEventIds,
      quota: this.getQuotaSnapshot(),
      diagnostics: {
        ...(statsError ? { statsError } : {}),
        ...(oddsError ? { oddsError } : {}),
        mappedEventCount: mappings.length,
      },
    };
    this.lastResult = result;
    return result;
  }

  private async getMappings(
    games: LiveGameState[],
    onError: (message: string) => void
  ): Promise<LiveEventIdMapping[]> {
    if (games.length === 0) return [];
    if (!this.odds.resolveEventIds) {
      return games.map(game => ({
        sourceEventId: game.eventId,
        providerEventId: game.eventId,
      }));
    }
    try {
      return await this.odds.resolveEventIds(games);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Event mapping failed");
      return [];
    }
  }
}
