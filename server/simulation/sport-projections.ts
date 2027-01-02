import type { PropMarket, SimulationSport } from "./types.js";

export type ExposureUnit = "minutes" | "snaps" | "routes" | "targets" | "pass_attempts" | "rush_attempts" | "plate_appearances" | "time_on_ice_minutes";

export interface MarketRate {
  /** Expected market events per one unit of the corresponding exposure. */
  ratePerExposure: number;
  exposureUnit: ExposureUnit;
  /** Effective, non-overlapping sample size used to estimate this rate. */
  effectiveSampleSize: number;
  /** ISO timestamp for the source snapshot used by the projection. */
  sourceAsOf: string;
}

interface BaseProjectionInput {
  sport: SimulationSport;
  playerId: string;
  teamId: string;
  /** One independently estimated rate per market. A rate is never borrowed across markets. */
  rates: Partial<Record<PropMarket, MarketRate>>;
  /** Optional multiplicative adjustments from independently sourced models. */
  adjustments?: {
    pace?: number;
    role?: number;
    opponent?: number;
    environment?: number;
  };
}

export type SportProjectionInput =
  | (BaseProjectionInput & { sport: "nba" | "ncaab"; minutes: number })
  | (BaseProjectionInput & {
      sport: "nfl" | "ncaaf";
      snaps: number;
      routes?: number;
      targets?: number;
      passAttempts?: number;
      rushAttempts?: number;
    })
  | (BaseProjectionInput & { sport: "nhl"; timeOnIceMinutes: number })
  | (BaseProjectionInput & { sport: "mlb"; plateAppearances: number });

export interface MarketProjection {
  sport: SimulationSport;
  playerId: string;
  teamId: string;
  market: PropMarket;
  mean: number;
  exposure: number;
  exposureUnit: ExposureUnit;
  effectiveSampleSize: number;
  sourceAsOf: string;
}

const ALLOWED_ADJUSTMENTS = ["pace", "role", "opponent", "environment"] as const;

function validateExposure(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 1000) {
    throw new Error("Invalid " + label + " exposure");
  }
}

function exposureFor(input: SportProjectionInput, unit: ExposureUnit): number {
  switch (unit) {
    case "minutes":
      if (input.sport !== "nba" && input.sport !== "ncaab") throw new Error("minutes exposure is only valid for basketball");
      return input.minutes;
    case "snaps":
      if (input.sport !== "nfl" && input.sport !== "ncaaf") throw new Error("snap exposure is only valid for football");
      return input.snaps;
    case "routes":
      if (input.sport !== "nfl" && input.sport !== "ncaaf") throw new Error("route exposure is only valid for football");
      return input.routes ?? 0;
    case "targets":
      if (input.sport !== "nfl" && input.sport !== "ncaaf") throw new Error("target exposure is only valid for football");
      return input.targets ?? 0;
    case "pass_attempts":
      if (input.sport !== "nfl" && input.sport !== "ncaaf") throw new Error("pass-attempt exposure is only valid for football");
      return input.passAttempts ?? 0;
    case "rush_attempts":
      if (input.sport !== "nfl" && input.sport !== "ncaaf") throw new Error("rush-attempt exposure is only valid for football");
      return input.rushAttempts ?? 0;
    case "time_on_ice_minutes":
      if (input.sport !== "nhl") throw new Error("time-on-ice exposure is only valid for hockey");
      return input.timeOnIceMinutes;
    case "plate_appearances":
      if (input.sport !== "mlb") throw new Error("plate-appearance exposure is only valid for baseball");
      return input.plateAppearances;
  }
}

export function projectSportMarkets(input: SportProjectionInput): MarketProjection[] {
  if (!input.playerId.trim() || !input.teamId.trim()) throw new Error("playerId and teamId are required");
  if (!input.rates || Object.keys(input.rates).length === 0) throw new Error("at least one market-specific rate is required");

  let adjustment = 1;
  for (const key of ALLOWED_ADJUSTMENTS) {
    const value = input.adjustments?.[key] ?? 1;
    if (!Number.isFinite(value) || value < 0.5 || value > 1.5) {
      throw new Error("adjustment " + key + " must be between 0.5 and 1.5");
    }
    adjustment *= value;
  }

  const output: MarketProjection[] = [];
  for (const [marketKey, rate] of Object.entries(input.rates) as [PropMarket, MarketRate][]) {
    if (!rate || !Number.isFinite(rate.ratePerExposure) || rate.ratePerExposure < 0 || rate.ratePerExposure > 100) {
      throw new Error("Invalid rate for market " + marketKey);
    }
    if (!Number.isFinite(rate.effectiveSampleSize) || rate.effectiveSampleSize < 0) {
      throw new Error("Invalid effective sample size for market " + marketKey);
    }
    const timestamp = Date.parse(rate.sourceAsOf);
    if (!Number.isFinite(timestamp) || timestamp > Date.now() + 5 * 60_000) {
      throw new Error("Invalid or future sourceAsOf for market " + marketKey);
    }
    const exposure = exposureFor(input, rate.exposureUnit);
    validateExposure(exposure, rate.exposureUnit);
    output.push({
      sport: input.sport,
      playerId: input.playerId,
      teamId: input.teamId,
      market: marketKey,
      mean: exposure * rate.ratePerExposure * adjustment,
      exposure,
      exposureUnit: rate.exposureUnit,
      effectiveSampleSize: rate.effectiveSampleSize,
      sourceAsOf: rate.sourceAsOf,
    });
  }
  return output;
}

/** Build the worker's player inputs from already-projected market means.
 * The worker still receives one player record; callers should pass the matching
 * market-specific mean and dispersion on each prop to avoid reusing one market's mean.
 */
export function toSimulationPlayer(
  projection: MarketProjection,
  dispersionK: number | null,
): { playerId: string; teamId: string; mean: number; dispersionK: number | null } {
  if (!Number.isFinite(projection.mean) || projection.mean < 0 || projection.mean > 1000) {
    throw new Error("Projected mean is outside the simulation worker's supported range");
  }
  if (dispersionK !== null && (!Number.isFinite(dispersionK) || dispersionK <= 0)) {
    throw new Error("dispersionK must be positive or null");
  }
  return {
    playerId: projection.playerId,
    teamId: projection.teamId,
    mean: projection.mean,
    dispersionK,
  };
}
