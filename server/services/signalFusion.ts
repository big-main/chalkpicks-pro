import {
  fetchSharpArbOpportunities,
  fetchSharpEVOpportunities,
  fetchSharpLowHoldLines,
  type SharpArbOpportunity,
  type SharpEVOpportunity,
  type SharpLowHoldLine,
} from "./dataService";
import { evaluateLiveProps, type LivePropEvaluation } from "./livePropScanner";
import { getLiveStatsRuntime } from "./liveStatsRuntime";
import type { LivePropMarket } from "./liveStatsTypes";

export type SignalStatus = "positive" | "neutral" | "warning" | "unavailable";
export type BoardStatus = "actionable" | "watch" | "insufficient_data";

export type FusionSignal = {
  agent: "ev" | "arb" | "low_hold" | "live_prop";
  kind: string;
  value: number | null;
  status: SignalStatus;
  source: string;
  observedAt: string | null;
  fresh: boolean;
  reason: string;
};

export type SignalCard = {
  id: string;
  eventId: string;
  eventName: string;
  sport: string;
  league?: string;
  marketType: string;
  selection?: string;
  line: number | null;
  books: string[];
  signals: FusionSignal[];
  overallStatus: BoardStatus;
  provenance: string[];
  disclaimer: string;
};

export type FusionDiagnostics = {
  providers: Record<
    string,
    { status: "ok" | "error"; count?: number; error?: string }
  >;
  partial: boolean;
  errors: string[];
};

export type SignalFusionBoard = {
  retrievedAt: string;
  signals: SignalCard[];
  diagnostics: FusionDiagnostics;
};

const DISCLAIMER =
  "Signals are model-generated observations from current data. They are not guarantees, financial advice, or live execution. Simulated / not placed.";
const FRESH_MS = 10 * 60_000;
const LIVE_FRESH_MS = 120_000;

function safeDate(value: unknown): string | null {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value)))
    return null;
  return value;
}

function freshness(observedAt: string | null, now: number, maxAge = FRESH_MS) {
  if (!observedAt) return false;
  const age = now - Date.parse(observedAt);
  return age >= 0 && age <= maxAge;
}

function statusFor(value: number | null, fresh: boolean): SignalStatus {
  if (value === null || !fresh) return "unavailable";
  return value > 0 ? "positive" : "neutral";
}

function cardStatus(signals: FusionSignal[]): BoardStatus {
  const usable = signals.filter(s => s.status !== "unavailable");
  if (!usable.length) return "insufficient_data";
  if (usable.some(s => s.status === "positive" && s.fresh)) return "actionable";
  return "watch";
}

function eventParts(eventName: string, league?: string) {
  const sport = (league || "unknown").toLowerCase();
  return { sport, league };
}

function evCard(row: SharpEVOpportunity, now: number): SignalCard {
  const observedAt = safeDate(row.detectedAt);
  const fresh = freshness(observedAt, now);
  const signal: FusionSignal = {
    agent: "ev",
    kind: "expected_value",
    value: Number.isFinite(row.evPercentage) ? row.evPercentage : null,
    status: statusFor(
      Number.isFinite(row.evPercentage) ? row.evPercentage : null,
      fresh
    ),
    source: "SharpAPI EV",
    observedAt,
    fresh,
    reason: fresh
      ? "Fresh server-provided EV observation."
      : "Missing or stale EV observation.",
  };
  const parts = eventParts(row.eventName, row.league);
  return {
    id: `ev:${row.id}`,
    eventId: row.id,
    eventName: row.eventName,
    ...parts,
    marketType: row.marketType,
    selection: row.selection,
    line: row.line,
    books: [row.sportsbook],
    signals: [signal],
    overallStatus: cardStatus([signal]),
    provenance: ["SharpAPI EV", row.sportsbook],
    disclaimer: DISCLAIMER,
  };
}

function arbCard(row: SharpArbOpportunity, now: number): SignalCard {
  const observedAt = safeDate(row.detectedAt);
  const fresh = freshness(observedAt, now);
  const value = Number.isFinite(row.estimatedNetProfitPercent)
    ? row.estimatedNetProfitPercent
    : null;
  const signal: FusionSignal = {
    agent: "arb",
    kind: "theoretical_arbitrage",
    value,
    status: statusFor(value, fresh),
    source: "SharpAPI arbitrage",
    observedAt,
    fresh,
    reason: fresh
      ? "Fresh theoretical arbitrage observation; fees, movement, limits, and suspension can invalidate it."
      : "Arbitrage observation is missing or stale.",
  };
  const first = row.legs[0];
  const parts = eventParts(row.eventName, row.league);
  return {
    id: `arb:${row.id}`,
    eventId: row.id,
    eventName: row.eventName,
    ...parts,
    marketType: "arbitrage",
    selection: first?.selection,
    line: first?.line ?? null,
    books: row.legs.map(l => l.sportsbook).filter(Boolean),
    signals: [signal],
    overallStatus: cardStatus([signal]),
    provenance: ["SharpAPI arbitrage", ...row.legs.map(l => l.sportsbook)],
    disclaimer: DISCLAIMER,
  };
}

function lowHoldCard(row: SharpLowHoldLine, now: number): SignalCard {
  const observedAt = safeDate(row.detectedAt);
  const fresh = freshness(observedAt, now);
  const value = Number.isFinite(row.holdPercent) ? row.holdPercent : null;
  const signal: FusionSignal = {
    agent: "low_hold",
    kind: "market_hold",
    value,
    status: statusFor(value === null ? null : -value, fresh),
    source: "SharpAPI low hold",
    observedAt,
    fresh,
    reason: fresh
      ? "Fresh low-hold observation; theoretical and sensitive to line movement."
      : "Low-hold observation is missing or stale.",
  };
  const parts = eventParts(row.eventName, row.league);
  return {
    id: `low_hold:${row.id}`,
    eventId: row.id,
    eventName: row.eventName,
    ...parts,
    marketType: row.marketType,
    line: row.line,
    books: row.books.map(b => b.sportsbook).filter(Boolean),
    signals: [signal],
    overallStatus: cardStatus([signal]),
    provenance: ["SharpAPI low hold", ...row.books.map(b => b.sportsbook)],
    disclaimer: DISCLAIMER,
  };
}

function liveCard(row: LivePropEvaluation, now: number): SignalCard {
  const observedAt = safeDate(row.updatedAt);
  const fresh = freshness(observedAt, now, LIVE_FRESH_MS);
  const value =
    row.evPct !== null && Number.isFinite(row.evPct) ? row.evPct : null;
  const positive = row.triage === "PLAY" && value !== null && fresh;
  const signal: FusionSignal = {
    agent: "live_prop",
    kind: `${row.side.toLowerCase()}_${row.market}`,
    value,
    status: positive
      ? "positive"
      : value === null || !fresh
        ? "unavailable"
        : "warning",
    source: "Live stats coordinator",
    observedAt,
    fresh,
    reason: row.reason,
  };
  return {
    id: `live_prop:${row.eventId}:${row.playerName}:${row.market}:${row.line}:${row.side}:${row.sportsbook}`,
    eventId: row.eventId,
    eventName: `${row.playerName} ${row.side} ${row.line}`,
    sport: "nba",
    league: "nba",
    marketType: row.market,
    selection: row.side,
    line: row.line,
    books: [row.sportsbook],
    signals: [signal],
    overallStatus: cardStatus([signal]),
    provenance: ["Live stats coordinator", row.sportsbook],
    disclaimer: DISCLAIMER,
  };
}

export async function getSignalFusionBoard(input: {
  sport?: string;
  liveOnly: boolean;
  markets: string[];
  limit: number;
}): Promise<SignalFusionBoard> {
  const now = Date.now();
  const retrievedAt = new Date(now).toISOString();
  const calls = await Promise.allSettled([
    fetchSharpEVOpportunities({ sport: input.sport, limit: input.limit }),
    fetchSharpArbOpportunities({
      sport: input.sport,
      limit: input.limit,
      liveOnly: input.liveOnly,
    }),
    fetchSharpLowHoldLines({ sport: input.sport, limit: input.limit }),
    getLiveStatsRuntime().scan(false, input.markets),
  ]);
  const names = ["ev", "arb", "low_hold", "live_props"];
  const providers: FusionDiagnostics["providers"] = {};
  const errors: string[] = [];
  calls.forEach((result, i) => {
    if (result.status === "fulfilled")
      providers[names[i]] = {
        status: "ok",
        count: Array.isArray(result.value)
          ? result.value.length
          : result.value.props.length,
      };
    else {
      const message =
        result.reason instanceof Error
          ? result.reason.message
          : "Provider unavailable";
      providers[names[i]] = { status: "error", error: message };
      errors.push(`${names[i]} unavailable`);
    }
  });
  const cards: SignalCard[] = [];
  if (calls[0].status === "fulfilled")
    cards.push(
      ...(calls[0].value as SharpEVOpportunity[])
        .filter(r => !input.liveOnly || r.isLive)
        .map(r => evCard(r, now))
    );
  if (calls[1].status === "fulfilled")
    cards.push(
      ...(calls[1].value as SharpArbOpportunity[]).map(r => arbCard(r, now))
    );
  if (calls[2].status === "fulfilled")
    cards.push(
      ...(calls[2].value as SharpLowHoldLine[])
        .filter(r => !input.liveOnly || r.isLive)
        .map(r => lowHoldCard(r, now))
    );
  if (calls[3].status === "fulfilled") {
    const result = calls[3].value;
    const evaluations = evaluateLiveProps({
      games: result.games,
      props: result.props,
    });
    cards.push(...evaluations.slice(0, input.limit).map(r => liveCard(r, now)));
  }
  return {
    retrievedAt,
    signals: cards.slice(0, input.limit),
    diagnostics: { providers, partial: errors.length > 0, errors },
  };
}
