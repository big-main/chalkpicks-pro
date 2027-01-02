export interface RateObservation {
  events: number;
  exposure: number;
  maps: number;
}
export interface PlayerRateWindow {
  ctKills?: RateObservation;
  tKills?: RateObservation;
  ctAssists?: RateObservation;
  tAssists?: RateObservation;
  deaths?: RateObservation;
  headshots?: RateObservation;
}
export interface PlayerRateWindows {
  L5?: PlayerRateWindow;
  L10?: PlayerRateWindow;
  L20?: PlayerRateWindow;
  d90?: PlayerRateWindow;
  d180?: PlayerRateWindow;
}
export interface RatePrior {
  ctKpr: number;
  tKpr: number;
  ctApr: number;
  tApr: number;
  dpr: number;
  hsRate: number;
}
export interface ShrunkRate {
  mean: number;
  variance: number;
  rawRecent: number | null;
  effectiveExposure: number;
  sourceWindow: "L20" | "d90" | "d180" | "role_prior";
  maps: number;
}
export interface ShrunkPlayerRates extends RatePrior {
  uncertainty: {
    ctKpr: ShrunkRate;
    tKpr: ShrunkRate;
    ctApr: ShrunkRate;
    tApr: ShrunkRate;
    dpr: ShrunkRate;
    hsRate: ShrunkRate;
  };
}
export interface ShrinkageOptions {
  minRecentMaps?: number;
  priorStrengthExposure?: number;
  maxRecentExposure?: number;
}
const clampRate = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
function validateObservation(o: RateObservation | undefined, label: string): void {
  if (!o) return;
  if (![o.events, o.exposure, o.maps].every(Number.isFinite) || o.events < 0 || o.exposure < 0 || o.maps < 0 || o.events > o.exposure * 10) {
    throw new Error("Invalid rate observation: " + label);
  }
}
function chooseObservation(w: PlayerRateWindows, key: keyof PlayerRateWindow, minMaps: number) {
  const candidates = [
    ["L20", w.L20?.[key]],
    ["d90", w.d90?.[key]],
    ["d180", w.d180?.[key]],
  ] as const;
  for (const [name, observation] of candidates) {
    if (observation && observation.exposure > 0 && observation.maps >= minMaps) return { name, observation };
  }
  return null;
}
/**
 * Gamma-Poisson shrinkage for event rates, or Beta-binomial shrinkage for proportions.
 * Nested windows are never summed: one recent window is selected, and its exposure/events
 * are subtracted from the six-month aggregate before the historical remainder informs the prior.
 * L5/L10 remain diagnostics and are deliberately not counted as independent evidence.
 */
export function shrinkRate(
  windows: PlayerRateWindows,
  metric: keyof PlayerRateWindow,
  rolePriorRate: number,
  options: ShrinkageOptions = {},
  isProportion = false,
): ShrunkRate {
  const minMaps = options.minRecentMaps ?? 8;
  const priorStrength = options.priorStrengthExposure ?? (isProportion ? 80 : 120);
  const maxRecentExposure = options.maxRecentExposure ?? 240;
  if (!Number.isFinite(rolePriorRate) || rolePriorRate < 0 || (isProportion && rolePriorRate > 1)) throw new Error("Invalid role prior for " + metric);
  for (const windowName of ["L5", "L10", "L20", "d90", "d180"] as const) validateObservation(windows[windowName]?.[metric], windowName + "." + metric);
  const chosen = chooseObservation(windows, metric, minMaps);
  const long = windows.d180?.[metric];
  let priorEvents = rolePriorRate * priorStrength;
  let priorExposure = priorStrength;
  if (long && chosen) {
    // The selected recent observation is nested in d180. Remove it before using the historical remainder.
    const remainderExposure = Math.max(0, long.exposure - chosen.observation.exposure);
    const remainderEvents = Math.max(0, long.events - chosen.observation.events);
    priorEvents += remainderEvents;
    priorExposure += remainderExposure;
  } else if (long && !chosen && long.exposure > 0 && long.maps >= minMaps) {
    // No sufficiently supported shorter window: use d180 as the observation, not as its own prior.
    priorEvents = rolePriorRate * priorStrength;
    priorExposure = priorStrength;
  }
  const observation = chosen?.observation ?? (long && long.exposure > 0 && long.maps >= minMaps ? long : undefined);
  const sourceWindow = chosen?.name ?? (observation ? "d180" : "role_prior");
  if (!observation || observation.exposure <= 0) {
    const mean = isProportion ? clampRate(rolePriorRate, 0, 1) : Math.max(0, rolePriorRate);
    const variance = isProportion ? mean * (1 - mean) / (priorExposure + 1) : mean / Math.max(1, priorExposure);
    return { mean, variance, rawRecent: null, effectiveExposure: 0, sourceWindow, maps: 0 };
  }
  const scale = Math.min(1, maxRecentExposure / observation.exposure);
  const effectiveExposure = observation.exposure * scale;
  const effectiveEvents = observation.events * scale;
  const rawRecent = observation.events / observation.exposure;
  if (isProportion) {
    const alpha = priorEvents + effectiveEvents;
    const beta = Math.max(0, priorExposure - priorEvents) + effectiveExposure - effectiveEvents;
    const total = alpha + beta;
    const mean = total > 0 ? alpha / total : rolePriorRate;
    return { mean, variance: mean * (1 - mean) / (total + 1), rawRecent, effectiveExposure, sourceWindow, maps: observation.maps };
  }
  const shape = priorEvents + effectiveEvents;
  const rate = priorExposure + effectiveExposure;
  return { mean: shape / rate, variance: shape / (rate * rate), rawRecent, effectiveExposure, sourceWindow, maps: observation.maps };
}
export function computeShrunkPlayerRates(
  windows: PlayerRateWindows,
  rolePrior: RatePrior,
  options: ShrinkageOptions = {},
): ShrunkPlayerRates {
  const ctKpr = shrinkRate(windows, "ctKills", rolePrior.ctKpr, options);
  const tKpr = shrinkRate(windows, "tKills", rolePrior.tKpr, options);
  const ctApr = shrinkRate(windows, "ctAssists", rolePrior.ctApr, options);
  const tApr = shrinkRate(windows, "tAssists", rolePrior.tApr, options);
  const dpr = shrinkRate(windows, "deaths", rolePrior.dpr, options);
  const hsRate = shrinkRate(windows, "headshots", rolePrior.hsRate, options, true);
  return {
    ctKpr: ctKpr.mean, tKpr: tKpr.mean, ctApr: ctApr.mean, tApr: tApr.mean, dpr: dpr.mean, hsRate: hsRate.mean,
    uncertainty: { ctKpr, tKpr, ctApr, tApr, dpr, hsRate },
  };
}
