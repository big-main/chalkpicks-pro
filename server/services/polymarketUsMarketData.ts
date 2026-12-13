/**
 * Read-only Polymarket US sports market discovery and executable quote adapter.
 * This module never imports authenticated order APIs and cannot submit orders.
 */
const BASE_URL = "https://gateway.polymarket.us";
const REQUEST_TIMEOUT_MS = 8_000;
const PAGE_SIZE = 100;
const MAX_PAGES = 5;
const MAX_MARKETS_PER_SCAN = 400;
const QUOTE_STALE_MS = 2_000;

type JsonRecord = Record<string, unknown>;
type PriceLevel = {
  px?: { value?: number | string; currency?: string };
  qty?: string | number;
};
type MarketRef = {
  id?: string;
  slug?: string;
  question?: string;
  title?: string;
  active?: boolean;
  closed?: boolean;
  archived?: boolean;
  sportsMarketType?: string;
  sportsMarketTypeV2?: string;
  marketType?: string;
  feeCoefficient?: number;
  gameStartTime?: string;
  marketSides?: Array<{
    id?: string;
    identifier?: string;
    description?: string;
    price?: string;
    long?: boolean;
  }>;
};
type EventRef = {
  id?: string;
  slug?: string;
  title?: string;
  subtitle?: string;
  category?: string;
  subcategory?: string;
  startTime?: string;
  eventDate?: string;
  startDate?: string;
  live?: boolean;
  ended?: boolean;
  active?: boolean;
  closed?: boolean;
  archived?: boolean;
  score?: string;
  elapsed?: string;
  period?: string;
  markets?: MarketRef[];
};

export type PolymarketUsScanOptions = {
  windowHours?: number;
  maxEvents?: number;
  now?: Date;
};

function record(value: unknown): JsonRecord {
  return value && typeof value === "object" ? (value as JsonRecord) : {};
}

function listFrom(value: unknown, key: string): unknown[] {
  if (Array.isArray(value)) return value;
  const nested = record(value)[key];
  return Array.isArray(nested) ? nested : [];
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function normalizePolymarketPrice(value: unknown): number | null {
  const raw = asNumber(record(value).value ?? value);
  if (raw === null) return null;
  const normalized = raw > 1 && raw <= 100 ? raw / 100 : raw;
  return normalized >= 0 && normalized <= 1 ? normalized : null;
}

function parseTime(...values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value !== "string" || !value) continue;
    const time = Date.parse(value);
    if (Number.isFinite(time)) return time;
  }
  return null;
}

function isSportsEvent(event: EventRef): boolean {
  const category = [event.category, event.subcategory]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return (
    category.includes("sport") ||
    category.includes("esport") ||
    (event.markets ?? []).some(m => Boolean(m.sportsMarketType))
  );
}

async function getJson(path: string): Promise<{ data: unknown; url: string }> {
  const url = new URL(path, BASE_URL);
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok)
    throw new Error(
      `Polymarket US HTTP ${response.status} for ${url.pathname}`
    );
  return { data: await response.json(), url: url.toString() };
}

async function fetchActiveEvents(
  maxEvents: number
): Promise<{ events: EventRef[]; pagesFetched: number; errors: string[] }> {
  const events: EventRef[] = [];
  const errors: string[] = [];
  let pagesFetched = 0;
  const pageCount = Math.min(MAX_PAGES, Math.ceil(maxEvents / PAGE_SIZE));
  for (let page = 0; page < pageCount; page++) {
    const params = new URLSearchParams({
      limit: String(Math.min(PAGE_SIZE, maxEvents - events.length)),
      offset: String(page * PAGE_SIZE),
      active: "true",
      closed: "false",
      archived: "false",
    });
    try {
      const result = await getJson(`/v1/events?${params.toString()}`);
      const pageEvents = listFrom(result.data, "events") as EventRef[];
      pagesFetched++;
      events.push(...pageEvents);
      if (pageEvents.length < PAGE_SIZE || events.length >= maxEvents) break;
    } catch (error) {
      errors.push(
        error instanceof Error ? error.message : "Event discovery failed"
      );
      break;
    }
  }
  return { events: events.filter(isSportsEvent), pagesFetched, errors };
}

function quoteTimestamp(data: JsonRecord): string | null {
  // transactTime timestamps the returned book snapshot. lastPriceSample.ts is
  // only the last trade time and must never be used as a proxy for book freshness.
  return asText(data.transactTime);
}

function depthAtLevels(levels: unknown[]): number {
  return levels.reduce<number>(
    (sum, item) => sum + (asNumber(record(item).qty) ?? 0),
    0
  );
}

export function calculateBookVwap(
  levels: unknown[],
  maxContracts: number,
  complement = false
): { price: number | null; filledContracts: number; complete: boolean } {
  let remaining = maxContracts;
  let notional = 0;
  let filledContracts = 0;
  for (const item of levels) {
    const row = record(item);
    const price = normalizePolymarketPrice(row.px);
    const quantity = Math.max(0, asNumber(row.qty) ?? 0);
    if (price === null || quantity <= 0) continue;
    const take = Math.min(remaining, quantity);
    notional += take * (complement ? 1 - price : price);
    filledContracts += take;
    remaining -= take;
    if (remaining <= 0) break;
  }
  return {
    price:
      filledContracts > 0
        ? Number((notional / filledContracts).toFixed(8))
        : null,
    filledContracts,
    complete: remaining <= 0,
  };
}

async function fetchMarketQuote(
  market: MarketRef,
  event: EventRef,
  nowMs: number
) {
  const slug = asText(market.slug);
  if (!slug)
    return {
      marketSlug: null,
      eventSlug: event.slug ?? null,
      status: "excluded",
      exclusionReasons: ["Missing market slug"],
    };
  try {
    const [bboResult, bookResult] = await Promise.all([
      getJson(`/v1/markets/${encodeURIComponent(slug)}/bbo`),
      getJson(`/v1/markets/${encodeURIComponent(slug)}/book`),
    ]);
    const bbo = record(record(bboResult.data).marketData);
    const book = record(record(bookResult.data).marketData);
    const bids = Array.isArray(book.bids) ? book.bids : [];
    const offers = Array.isArray(book.offers) ? book.offers : [];
    const bestBid =
      normalizePolymarketPrice(bbo.bestBid) ??
      normalizePolymarketPrice(record(bids[0]).px);
    const bestAsk =
      normalizePolymarketPrice(bbo.bestAsk) ??
      normalizePolymarketPrice(record(offers[0]).px);
    const bidQty = asNumber(bbo.bidShares) ?? depthAtLevels(bids);
    const askQty = asNumber(bbo.askShares) ?? depthAtLevels(offers);
    const state = asText(book.state) ?? asText(bbo.state) ?? "UNKNOWN";
    const timestamp = quoteTimestamp(book);
    const quoteAgeMs = timestamp
      ? Math.max(0, nowMs - Date.parse(timestamp))
      : null;
    const spread =
      bestAsk !== null && bestBid !== null ? bestAsk - bestBid : null;
    const buyYesVwap = calculateBookVwap(offers, 10);
    const buyNoVwap = calculateBookVwap(bids, 10, true);
    const exclusionReasons: string[] = [];
    if (state !== "MARKET_STATE_OPEN")
      exclusionReasons.push(`Market state is ${state}`);
    if (bestAsk === null || bestBid === null)
      exclusionReasons.push("Missing executable BBO");
    if (!offers.length) exclusionReasons.push("No ask-side order-book depth");
    if (quoteAgeMs === null)
      exclusionReasons.push("Exchange quote timestamp unavailable");
    else if (quoteAgeMs > QUOTE_STALE_MS)
      exclusionReasons.push(`Quote older than ${QUOTE_STALE_MS}ms`);
    if (spread !== null && spread < 0)
      exclusionReasons.push("Crossed order book");
    return {
      marketSlug: slug,
      marketId: market.id ?? null,
      question: market.question ?? market.title ?? null,
      sportsMarketType:
        market.sportsMarketTypeV2 ??
        market.sportsMarketType ??
        market.marketType ??
        null,
      feeCoefficient: asNumber(market.feeCoefficient),
      eventSlug: event.slug ?? null,
      eventTitle: event.title ?? null,
      marketActive: market.active === true,
      marketClosed: market.closed === true,
      marketArchived: market.archived === true,
      state,
      quoteTimestamp: timestamp,
      quoteAgeMs,
      bestBid,
      bestAsk,
      bestBidCents:
        bestBid === null ? null : Number((bestBid * 100).toFixed(2)),
      bestAskCents:
        bestAsk === null ? null : Number((bestAsk * 100).toFixed(2)),
      impliedProbabilityAtAsk: bestAsk,
      spread,
      spreadCents: spread === null ? null : Number((spread * 100).toFixed(2)),
      bidDepthContracts: bidQty,
      askDepthContracts: askQty,
      bidLevels: bids.length,
      askLevels: offers.length,
      buyYes10ContractVwap: buyYesVwap,
      buyNo10ContractVwap: buyNoVwap,
      feeSchedule:
        market.feeCoefficient === undefined
          ? "fee coefficient not supplied on event market object"
          : "fee coefficient supplied; fee formula and side-specific application require verified schedule before net EV",

      executableQuoteVerified:
        state === "MARKET_STATE_OPEN" &&
        bestAsk !== null &&
        offers.length > 0 &&
        quoteAgeMs !== null &&
        quoteAgeMs <= QUOTE_STALE_MS,
      exclusionReasons,
      marketSource: bboResult.url,
      orderBookSource: bookResult.url,
    };
  } catch (error) {
    return {
      marketSlug: slug,
      eventSlug: event.slug ?? null,
      question: market.question ?? null,
      executableQuoteVerified: false,
      status: "unavailable",
      exclusionReasons: [
        error instanceof Error ? error.message : "Market quote unavailable",
      ],
    };
  }
}

export async function scanPolymarketUsSports(
  options: PolymarketUsScanOptions = {}
) {
  const now = options.now ?? new Date();
  const windowHours = Math.min(12, Math.max(1, options.windowHours ?? 12));
  const maxEvents = Math.min(500, Math.max(1, options.maxEvents ?? 200));
  const discovery = await fetchActiveEvents(maxEvents);
  const nowMs = now.getTime();
  const endMs = nowMs + windowHours * 60 * 60 * 1000;
  const candidates = discovery.events
    .flatMap(event => {
      if (
        event.ended === true ||
        event.closed === true ||
        event.archived === true
      )
        return [];
      const startMs = parseTime(
        event.startTime,
        event.eventDate,
        event.startDate
      );
      const live =
        event.live === true || (startMs !== null && startMs <= nowMs);
      const upcoming = startMs !== null && startMs > nowMs && startMs <= endMs;
      if (!live && !upcoming) return [];
      return (event.markets ?? [])
        .filter(
          market =>
            market.active === true &&
            market.closed !== true &&
            market.archived !== true
        )
        .map(market => ({
          event,
          market,
          classification: live ? ("LIVE" as const) : ("UPCOMING" as const),
          startTime: startMs === null ? null : new Date(startMs).toISOString(),
        }));
    })
    .slice(0, MAX_MARKETS_PER_SCAN);

  const quotes: Array<Record<string, unknown>> = [];
  let cursor = 0;
  const workers = Array.from(
    { length: Math.min(8, candidates.length) },
    async () => {
      while (cursor < candidates.length) {
        const index = cursor++;
        const item = candidates[index]!;
        const quote = await fetchMarketQuote(item.market, item.event, nowMs);
        quotes.push({
          ...quote,
          classification: item.classification,
          eventStartTime: item.startTime,
          eventLive: item.event.live === true,
          eventScore: item.event.score ?? null,
          eventPeriod: item.event.period ?? null,
          eventElapsed: item.event.elapsed ?? null,
          eventStatusSource: `${BASE_URL}/v1/events/${encodeURIComponent(item.event.slug ?? "")}`,
        });
      }
    }
  );
  await Promise.all(workers);
  const live = quotes.filter(q => q.classification === "LIVE");
  const upcoming = quotes.filter(q => q.classification === "UPCOMING");
  const verifiedQuotes = quotes.filter(
    q => q.executableQuoteVerified === true
  ).length;
  return {
    source: BASE_URL,
    readOnly: true,
    generatedAt: now.toISOString(),
    windowHours,
    discovery: {
      pagesFetched: discovery.pagesFetched,
      sportsEventsDiscovered: discovery.events.length,
      candidateMarkets: candidates.length,
      quotedMarkets: quotes.length,
      verifiedExecutableQuotes: verifiedQuotes,
      errors: discovery.errors,
      capped: candidates.length >= MAX_MARKETS_PER_SCAN,
    },
    live,
    upcoming,
    qualification: {
      qualifyingPicks: 0,
      reason:
        "This adapter verifies venue quotes and order-book depth only. Independent probability, fee schedule and event-source reconciliation are separate gates; no candidate is promoted to +EV here.",
    },
  };
}
