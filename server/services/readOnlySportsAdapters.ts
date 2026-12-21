import type { Bookmaker, Market, OddsEvent, Outcome } from "./dataService";

const DEFAULT_BASE_URL = "https://api.odds-api.net/v1";
const DEFAULT_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;

export type ReadOnlySource = "odds-api.net" | "espn-public";

export type ReadOnlyFeedMeta = {
  source: ReadOnlySource;
  sourceUrl: string;
  fetchedAt: string;
  freshUntil: string;
  stale: boolean;
  rights: "open-public" | "provider-licensed";
  commercialUse: boolean;
};

export type ReadOnlyUnavailable = {
  available: false;
  reason: "missing_key" | "request_failed";
  message: string;
  data: [];
};

export type ReadOnlyAvailable<T> = {
  available: true;
  data: T;
  meta: ReadOnlyFeedMeta;
};

export type ReadOnlyResult<T> = ReadOnlyAvailable<T> | ReadOnlyUnavailable;

type CacheEntry = { expiresAt: number; value: unknown };
const cache = new Map<string, CacheEntry>();

export type OddsApiEventSummary = {
  event_id: string;
  sport: string | null;
  league: string | null;
  start_time: number | null;
  home_team: string | null;
  away_team: string | null;
  event_state: string | null;
};

type OddsApiEventListResponse = {
  items?: unknown[];
  count?: number;
  next_cursor?: string | null;
};

type OddsApiOddLine = {
  bookmaker?: string;
  market_key?: string;
  type?: string;
  period?: number;
  line?: string | null;
  side?: string | null;
  selection_name?: string | null;
  odds?: number | null;
  is_available?: boolean;
};

type OddsApiOddsSnapshotResponse = {
  event_id?: string;
  as_of_ts_ms?: number | null;
  ttl_seconds?: number | null;
  items?: OddsApiOddLine[];
};

function baseUrl(): string {
  return (process.env.ODDS_API_BASE_URL || DEFAULT_BASE_URL).replace(
    /\/+$/,
    ""
  );
}

function sourceMeta(
  path: string,
  ttlMs: number,
  fetchedAt = Date.now()
): ReadOnlyFeedMeta {
  return {
    source: "odds-api.net",
    sourceUrl: `${baseUrl()}${path}`,
    fetchedAt: new Date(fetchedAt).toISOString(),
    freshUntil: new Date(fetchedAt + ttlMs).toISOString(),
    stale: false,
    rights: "provider-licensed",
    commercialUse: false,
  };
}

function unavailable(
  reason: ReadOnlyUnavailable["reason"],
  message: string
): ReadOnlyUnavailable {
  return { available: false, reason, message, data: [] };
}

async function requestJson<T>(
  path: string,
  params?: Record<string, string | number>
): Promise<T> {
  const key = process.env.ODDS_API_KEY;
  if (!key) throw new Error("missing_key");

  const url = new URL(`${baseUrl()}${path}`);
  for (const [name, value] of Object.entries(params ?? {}))
    url.searchParams.set(name, String(value));
  const response = await fetch(url, {
    headers: { Accept: "application/json", "X-API-Key": key },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok)
    throw new Error(`Odds API request failed: HTTP ${response.status}`);
  return (await response.json()) as T;
}

function cached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

function store<T>(key: string, value: T, ttlMs: number): void {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asNullableNumber(value: unknown): number | null {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function toIsoTime(value: number | null): string | null {
  if (value === null) return null;
  const milliseconds = value < 10_000_000_000 ? value * 1000 : value;
  const date = new Date(milliseconds);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function normalizeEvent(value: unknown): OddsApiEventSummary {
  const event = asRecord(value);
  return {
    event_id: String(event.event_id ?? event.id ?? ""),
    sport: asNullableString(event.sport),
    league: asNullableString(event.league),
    start_time: asNullableNumber(event.start_time),
    home_team: asNullableString(event.home_team),
    away_team: asNullableString(event.away_team),
    event_state: asNullableString(event.event_state),
  };
}

function decimalToAmerican(decimal: number): number {
  if (!Number.isFinite(decimal) || decimal <= 1)
    throw new Error("Invalid decimal odds");
  return decimal >= 2
    ? Math.round((decimal - 1) * 100)
    : Math.round(-100 / (decimal - 1));
}

function marketKey(value: OddsApiOddLine): string {
  const key = (value.market_key || value.type || "").toLowerCase();
  if (key.includes("handicap") || key.includes("spread")) return "spreads";
  if (key.includes("total")) return "totals";
  return "h2h";
}

function normalizeOutcome(line: OddsApiOddLine): Outcome | null {
  const decimal = asNullableNumber(line.odds);
  if (decimal === null || line.is_available === false) return null;
  try {
    const outcome: Outcome = {
      name: line.selection_name || line.side || "Unknown",
      price: decimalToAmerican(decimal),
    };
    const point = asNullableNumber(line.line);
    if (point !== null) outcome.point = point;
    return outcome;
  } catch {
    return null;
  }
}

export function normalizeOddsApiSnapshot(
  event: OddsApiEventSummary,
  snapshot: OddsApiOddsSnapshotResponse
): OddsEvent {
  const bookmakerMap = new Map<string, Bookmaker>();
  for (const line of snapshot.items ?? []) {
    const outcome = normalizeOutcome(line);
    if (!outcome) continue;
    const title = line.bookmaker || "Unknown bookmaker";
    const key = title.toLowerCase().replace(/\s+/g, "-");
    const bookmaker = bookmakerMap.get(key) ?? {
      key,
      title,
      lastUpdate: new Date(snapshot.as_of_ts_ms ?? Date.now()).toISOString(),
      markets: [],
    };
    const keyForMarket = marketKey(line);
    let market = bookmaker.markets.find(
      (item: Market) => item.key === keyForMarket
    );
    if (!market) {
      market = {
        key: keyForMarket,
        lastUpdate: bookmaker.lastUpdate,
        outcomes: [],
      };
      bookmaker.markets.push(market);
    }
    market.outcomes.push(outcome);
    bookmakerMap.set(key, bookmaker);
  }

  return {
    id: event.event_id,
    sport: event.sport || "unknown",
    sportKey: event.sport || "unknown",
    homeTeam: event.home_team || "Home team",
    awayTeam: event.away_team || "Away team",
    commenceTime: toIsoTime(event.start_time) || new Date().toISOString(),
    bookmakers: Array.from(bookmakerMap.values()),
  };
}

export async function getOddsApiSports(): Promise<ReadOnlyResult<unknown[]>> {
  const key = "odds-api:sports";
  const hit = cached<unknown[]>(key);
  if (hit)
    return {
      available: true,
      data: hit,
      meta: sourceMeta("/sports", DEFAULT_TTL_MS),
    };
  if (!process.env.ODDS_API_KEY)
    return unavailable("missing_key", "ODDS_API_KEY is not configured");
  try {
    const response = await requestJson<unknown>("/sports");
    const data = Array.isArray(response)
      ? response
      : ((asRecord(response).items as unknown[] | undefined) ?? []);
    store(key, data, 24 * 60 * 60 * 1000);
    return {
      available: true,
      data,
      meta: sourceMeta("/sports", 24 * 60 * 60 * 1000),
    };
  } catch (error) {
    return unavailable(
      "request_failed",
      error instanceof Error ? error.message : "Odds API request failed"
    );
  }
}

export async function getOddsApiEvents(
  input: {
    sport?: string;
    league?: string;
    limit?: number;
  } = {}
): Promise<ReadOnlyResult<OddsApiEventSummary[]>> {
  const params: Record<string, string | number> = {};
  if (input.sport) params.sport = input.sport;
  if (input.league) params.league = input.league;
  if (input.limit !== undefined)
    params.limit = Math.min(Math.max(input.limit, 1), 100);
  const query = new URLSearchParams(
    Object.entries(params).map(([k, v]) => [k, String(v)])
  ).toString();
  const path = `/events${query ? `?${query}` : ""}`;
  const key = `odds-api:events:${query}`;
  const hit = cached<OddsApiEventSummary[]>(key);
  if (hit)
    return {
      available: true,
      data: hit,
      meta: sourceMeta(path, DEFAULT_TTL_MS),
    };
  if (!process.env.ODDS_API_KEY)
    return unavailable("missing_key", "ODDS_API_KEY is not configured");
  try {
    const response = await requestJson<OddsApiEventListResponse | unknown[]>(
      "/events",
      params
    );
    const raw = Array.isArray(response) ? response : (response.items ?? []);
    const data = raw
      .map(normalizeEvent)
      .filter(event => event.event_id.length > 0);
    store(key, data, DEFAULT_TTL_MS);
    return { available: true, data, meta: sourceMeta(path, DEFAULT_TTL_MS) };
  } catch (error) {
    return unavailable(
      "request_failed",
      error instanceof Error ? error.message : "Odds API request failed"
    );
  }
}

export async function getOddsApiEventOdds(
  event: OddsApiEventSummary
): Promise<ReadOnlyResult<OddsEvent>> {
  const path = `/events/${encodeURIComponent(event.event_id)}/odds/snapshot`;
  const key = `odds-api:odds:${event.event_id}`;
  const hit = cached<OddsEvent>(key);
  if (hit)
    return {
      available: true,
      data: hit,
      meta: sourceMeta(path, DEFAULT_TTL_MS),
    };
  if (!process.env.ODDS_API_KEY)
    return unavailable("missing_key", "ODDS_API_KEY is not configured");
  try {
    const snapshot = await requestJson<OddsApiOddsSnapshotResponse>(path);
    const ttlMs = Math.max(
      30_000,
      Math.min((snapshot.ttl_seconds ?? 300) * 1000, 15 * 60 * 1000)
    );
    const data = normalizeOddsApiSnapshot(event, snapshot);
    store(key, data, ttlMs);
    return {
      available: true,
      data,
      meta: sourceMeta(path, ttlMs, snapshot.as_of_ts_ms ?? Date.now()),
    };
  } catch (error) {
    return unavailable(
      "request_failed",
      error instanceof Error ? error.message : "Odds API request failed"
    );
  }
}

export function clearReadOnlySportsAdapterCache(): void {
  cache.clear();
}
