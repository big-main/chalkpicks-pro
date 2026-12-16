import { americanToImplied, expectedValue } from "../../shared/oddsMath";
import { QUANT_CONFIG } from "../../shared/quantConfig";
import type { LiveGameState, LivePropMarket } from "./liveStatsTypes";

type PropKey = string;

export type LivePropEvaluation = {
  eventId: string;
  playerName: string;
  market: string;
  line: number;
  sportsbook: string;
  side: "Over" | "Under";
  americanOdds: number;
  evPct: number | null;
  consensusProbability: number | null;
  independentModelProbability: number | null;
  triage: "PLAY" | "WATCH" | "PASS";
  reason: string;
  updatedAt: string;
};

export type LivePropScanInput = {
  games: LiveGameState[];
  props: LivePropMarket[];
  now?: number;
  independentModelProbability?: (prop: LivePropMarket) => number | undefined;
};

function key(prop: LivePropMarket): PropKey {
  return [
    prop.eventId,
    prop.playerName.toLowerCase(),
    prop.market,
    prop.line,
  ].join("|");
}

function isFresh(updatedAt: string, now: number): boolean {
  const timestamp = Date.parse(updatedAt);
  return (
    Number.isFinite(timestamp) && timestamp <= now && now - timestamp <= 120_000
  );
}

function consensusFor(
  prop: LivePropMarket,
  pair: LivePropMarket[]
): number | null {
  const opposing = pair.filter(candidate => candidate.side !== prop.side);
  if (opposing.length === 0) return null;
  const probabilities = opposing
    .filter(candidate => candidate.sportsbook !== prop.sportsbook)
    .map(candidate => americanToImplied(candidate.americanOdds));
  if (probabilities.length === 0) return null;
  return (
    probabilities.reduce((sum, value) => sum + value, 0) / probabilities.length
  );
}

export function evaluateLiveProps(
  input: LivePropScanInput
): LivePropEvaluation[] {
  const now = input.now ?? Date.now();
  const liveEventIds = new Set(
    input.games
      .filter(game => game.status === "in_progress")
      .map(game => game.eventId)
  );
  const grouped = new Map<PropKey, LivePropMarket[]>();
  for (const prop of input.props) {
    const list = grouped.get(key(prop)) ?? [];
    list.push(prop);
    grouped.set(key(prop), list);
  }

  const results: LivePropEvaluation[] = [];
  for (const [, group] of grouped) {
    for (const prop of group) {
      const modelProbability = input.independentModelProbability?.(prop);
      const consensusProbability = consensusFor(prop, group);
      const base = {
        eventId: prop.eventId,
        playerName: prop.playerName,
        market: prop.market,
        line: prop.line,
        sportsbook: prop.sportsbook,
        side: prop.side,
        americanOdds: prop.americanOdds,
        evPct:
          modelProbability === undefined
            ? null
            : expectedValue(modelProbability, prop.americanOdds),
        consensusProbability,
        independentModelProbability: modelProbability ?? null,
        updatedAt: prop.updatedAt,
      } satisfies Omit<LivePropEvaluation, "triage" | "reason">;

      if (!liveEventIds.has(prop.eventId)) {
        results.push({
          ...base,
          triage: "PASS",
          reason: "Event is not confirmed in progress.",
        });
      } else if (prop.suspended) {
        results.push({
          ...base,
          triage: "WATCH",
          reason: "Market is suspended.",
        });
      } else if (!isFresh(prop.updatedAt, now)) {
        results.push({
          ...base,
          triage: "WATCH",
          reason: "Market quote is stale.",
        });
      } else if (modelProbability === undefined) {
        results.push({
          ...base,
          triage: "WATCH",
          reason:
            "Independent server-side model probability is unavailable; consensus-only signals are not executable.",
        });
      } else if (modelProbability <= 0 || modelProbability >= 1) {
        results.push({
          ...base,
          triage: "WATCH",
          reason: "Independent model probability is invalid.",
        });
      } else if ((base.evPct ?? -Infinity) < QUANT_CONFIG.minEvPct.prop) {
        results.push({
          ...base,
          triage: "PASS",
          reason:
            "Deterministic expected value is below the configured player-prop threshold.",
        });
      } else {
        results.push({
          ...base,
          triage: "PLAY",
          reason:
            "Fresh quote, live event, and independent model probability cleared the EV gate.",
        });
      }
    }
  }
  return results.sort(
    (a, b) => (b.evPct ?? -Infinity) - (a.evPct ?? -Infinity)
  );
}
