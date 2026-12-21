import type {
  LiveEventIdMapping,
  LiveGameState,
  LiveOddsProvider,
  LivePropMarket,
  ProviderMetrics,
  QuotaSnapshot,
} from "./liveStatsTypes";

const DEFAULT_BASE_URL = "https://api.the-odds-api.com/v4";
const SPORT_KEY = "basketball_nba";

type FetchLike = typeof fetch;

type RawOutcome = {
  name?: string;
  description?: string;
  point?: number | string;
  price?: number | string;
};

type RawMarket = {
  key?: string;
  last_update?: string;
  status?: string;
  outcomes?: RawOutcome[];
};

type RawBookmaker = {
  key?: string;
  title?: string;
  markets?: RawMarket[];
};

type RawEvent = {
  id?: string;
  commence_time?: string;
  home_team?: string;
  away_team?: string;
  bookmakers?: RawBookmaker[];
};

type RetryableResponse = Response & { headers: Headers };

function numberOrUndefined(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function normalizeTeam(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return undefined;
  return Math.max(0, timestamp - Date.now());
}

function asObject(value: unknown): RawEvent | null {
  return value && typeof value === "object" ? (value as RawEvent) : null;
}

export class TheOddsApiLiveOddsProvider implements LiveOddsProvider {
  private quota: QuotaSnapshot | undefined;
  private nextAllowedAtMs = 0;
  private metrics: ProviderMetrics;

  constructor(
    private readonly options: {
      apiKey?: string;
      baseUrl?: string;
      fetchImpl?: FetchLike;
      now?: () => number;
    } = {}
  ) {
    const configured = Boolean(options.apiKey ?? process.env.ODDS_API_KEY);
    this.metrics = {
      provider: "The Odds API",
      configured,
      status: configured ? "ready" : "missing_configuration",
      requestCount: 0,
      successCount: 0,
      errorCount: 0,
      rateLimitCount: 0,
    };
  }

  async resolveEventIds(games: LiveGameState[]): Promise<LiveEventIdMapping[]> {
    if (games.length === 0 || !this.apiKey) return [];
    const payload = await this.requestJson<unknown>(
      `/sports/${SPORT_KEY}/events?dateFormat=iso`
    );
    const events = Array.isArray(payload)
      ? payload
          .map(asObject)
          .filter((event): event is RawEvent => event !== null)
      : [];

    const mappings: LiveEventIdMapping[] = [];
    for (const game of games) {
      const matching = events.find(event => {
        if (!event.id || !event.home_team || !event.away_team) return false;
        const sameTeams =
          normalizeTeam(event.home_team) === normalizeTeam(game.homeTeam) &&
          normalizeTeam(event.away_team) === normalizeTeam(game.awayTeam);
        if (!sameTeams) return false;
        const sourceStart = Date.parse(game.startTime);
        const providerStart = Date.parse(event.commence_time ?? "");
        return (
          !Number.isFinite(sourceStart) ||
          !Number.isFinite(providerStart) ||
          Math.abs(sourceStart - providerStart) <= 6 * 60 * 60 * 1000
        );
      });
      if (matching?.id) {
        mappings.push({
          sourceEventId: game.eventId,
          providerEventId: matching.id,
        });
      }
    }
    return mappings;
  }

  async getLiveProps(input: {
    eventIds: string[];
    markets: string[];
  }): Promise<LivePropMarket[]> {
    if (!this.apiKey || input.eventIds.length === 0) return [];
    this.assertBackoffWindow();
    const props: LivePropMarket[] = [];
    const requestedMarkets = new Set(input.markets);

    // Event odds calls are intentionally sequential. This avoids a browser-
    // sized burst and makes Retry-After/quota behavior predictable.
    for (const eventId of input.eventIds) {
      const payload = await this.requestJson<unknown>(
        `/sports/${SPORT_KEY}/events/${encodeURIComponent(eventId)}/odds?regions=us&markets=${encodeURIComponent(input.markets.join(","))}&oddsFormat=american&dateFormat=iso`
      );
      const event = asObject(payload);
      if (!event?.id) continue;
      for (const bookmaker of event.bookmakers ?? []) {
        for (const market of bookmaker.markets ?? []) {
          const marketKey = market.key;
          const updatedAt = market.last_update;
          if (!marketKey || !requestedMarkets.has(marketKey) || !updatedAt)
            continue;
          for (const outcome of market.outcomes ?? []) {
            const side = outcome.name?.trim();
            const line = numberOrUndefined(outcome.point);
            const americanOdds = numberOrUndefined(outcome.price);
            const playerName = outcome.description?.trim();
            if (
              (side !== "Over" && side !== "Under") ||
              !playerName ||
              line === undefined ||
              americanOdds === undefined ||
              americanOdds === 0
            ) {
              continue;
            }
            props.push({
              eventId: event.id,
              sportsbook: bookmaker.title ?? bookmaker.key ?? "unknown",
              market: marketKey,
              playerName,
              side,
              line,
              americanOdds,
              updatedAt,
              suspended: market.status === "suspended",
            });
          }
        }
      }
    }
    return props;
  }

  getQuotaSnapshot(): QuotaSnapshot | undefined {
    return this.quota ? { ...this.quota } : undefined;
  }

  getMetrics(): ProviderMetrics {
    return {
      ...this.metrics,
      quota: this.getQuotaSnapshot(),
    };
  }

  private get apiKey(): string {
    return this.options.apiKey ?? process.env.ODDS_API_KEY ?? "";
  }

  private get fetchImpl(): FetchLike {
    return this.options.fetchImpl ?? fetch;
  }

  private get now(): () => number {
    return this.options.now ?? Date.now;
  }

  private assertBackoffWindow(): void {
    const remainingMs = this.nextAllowedAtMs - this.now();
    if (remainingMs > 0) {
      this.metrics.status = "rate_limited";
      this.quota = {
        ...this.quota,
        retryAfterMs: remainingMs,
        nextAllowedAt: new Date(this.nextAllowedAtMs).toISOString(),
      };
      throw new Error(
        `The Odds API retry window is active for ${remainingMs}ms`
      );
    }
    if (this.quota?.remaining === 0) {
      this.metrics.status = "quota_exhausted";
      throw new Error("The Odds API quota is exhausted");
    }
  }

  private async requestJson<T>(path: string): Promise<T> {
    this.assertBackoffWindow();
    const startedAt = this.now();
    this.metrics.requestCount += 1;
    this.metrics.lastRequestAt = new Date(startedAt).toISOString();
    const url = `${this.options.baseUrl ?? DEFAULT_BASE_URL}${path}${path.includes("?") ? "&" : "?"}apiKey=${encodeURIComponent(this.apiKey)}`;
    let response: RetryableResponse;
    try {
      response = await this.fetchImpl(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "chalkpicks-live-coordinator/1.0",
        },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      this.metrics.errorCount += 1;
      this.metrics.status = "error";
      this.metrics.lastError =
        error instanceof Error ? error.message : "Network request failed";
      throw error;
    }

    this.updateQuota(response.headers);
    if (!response.ok) {
      this.metrics.errorCount += 1;
      if (response.status === 429) {
        const retryAfterMs = parseRetryAfter(
          response.headers.get("retry-after")
        );
        this.nextAllowedAtMs = this.now() + (retryAfterMs ?? 5_000);
        this.quota = {
          ...this.quota,
          retryAfterMs: retryAfterMs ?? 5_000,
          nextAllowedAt: new Date(this.nextAllowedAtMs).toISOString(),
        };
        this.metrics.rateLimitCount += 1;
        this.metrics.status = "rate_limited";
      } else if (this.quota?.remaining === 0) {
        this.metrics.status = "quota_exhausted";
      } else {
        this.metrics.status = "error";
      }
      this.metrics.lastError = `The Odds API returned HTTP ${response.status}`;
      throw new Error(this.metrics.lastError);
    }

    try {
      const payload = (await response.json()) as T;
      this.metrics.successCount += 1;
      this.metrics.status =
        this.quota?.remaining === 0 ? "quota_exhausted" : "healthy";
      this.metrics.lastSuccessAt = new Date(this.now()).toISOString();
      this.metrics.lastLatencyMs = this.now() - startedAt;
      return payload;
    } catch (error) {
      this.metrics.errorCount += 1;
      this.metrics.status = "error";
      this.metrics.lastError =
        error instanceof Error ? error.message : "Invalid provider response";
      throw error;
    }
  }

  private updateQuota(headers: Headers): void {
    const remaining = numberOrUndefined(headers.get("x-requests-remaining"));
    const used = numberOrUndefined(headers.get("x-requests-used"));
    const lastCost = numberOrUndefined(headers.get("x-requests-last"));
    this.quota = {
      ...this.quota,
      ...(remaining === undefined ? {} : { remaining }),
      ...(used === undefined ? {} : { used }),
      ...(lastCost === undefined ? {} : { lastCost }),
    };
    this.metrics.quota = this.getQuotaSnapshot();
  }
}
