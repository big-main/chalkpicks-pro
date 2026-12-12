import {
  americanToDecimal,
  americanToImplied,
  devig,
  expectedValue,
  kellyFraction,
} from "../../shared/oddsMath";
import { QUANT_CONFIG, type QuantTier } from "../../shared/quantConfig";

export type PropDistribution = {
  mean: number;
  median: number;
  pOver: number;
  pUnder: number;
  pPush: number;
  nSims: number;
  seed: number;
};

export type GateState = {
  open: string[];
  cleared: string[];
};

export type PropPriceInput = {
  mean: number;
  dispersion: number;
  line: number;
  odds: number;
  underOdds?: number;
  snapshotAt: string;
  playerAvailable: boolean;
  roleConfirmed: boolean;
  lineupConfirmed: boolean;
  depth?: number;
  sport?: "nba" | "nfl" | "nhl" | "mlb" | "ncaab" | "ncaaf" | "other";
  starterConfirmed?: boolean;
  weatherConfirmed?: boolean;
  umpireConfirmed?: boolean;
};

export type PropPriceOutput = {
  tier: QuantTier;
  confidence: number;
  fairProbability: number | null;
  fairMethod: "negative_binomial_monte_carlo" | null;
  evPct: number | null;
  stakePctBankroll: number;
  prop: PropDistribution | null;
  gates: GateState;
  reason?: string;
};

function assertFinitePositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0)
    throw new Error(`${label} must be positive`);
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function gammaSample(shape: number, random: () => number): number {
  if (shape < 1)
    return gammaSample(shape + 1, random) * Math.pow(random(), 1 / shape);
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x = 0;
    let v = 0;
    do {
      const u1 = Math.max(random(), Number.EPSILON);
      const u2 = Math.max(random(), Number.EPSILON);
      x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      v = 1 + c * x;
    } while (v <= 0);
    v *= v * v;
    const u = Math.max(random(), Number.EPSILON);
    if (
      u < 1 - 0.0331 * x ** 4 ||
      Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))
    )
      return d * v;
  }
}

function poissonSample(lambda: number, random: () => number): number {
  if (lambda <= 0) return 0;
  if (lambda > 40) {
    const u1 = Math.max(random(), Number.EPSILON);
    const u2 = Math.max(random(), Number.EPSILON);
    const normal = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * normal));
  }
  const limit = Math.exp(-lambda);
  let product = 1;
  let count = 0;
  do {
    count += 1;
    product *= Math.max(random(), Number.EPSILON);
  } while (product > limit);
  return count - 1;
}

/** Seeded Gamma-Poisson simulation; count props use a negative-binomial mixture. */
export function simulateCountProp(
  mean: number,
  dispersion: number,
  line: number,
  n = QUANT_CONFIG.propSimulation.trials,
  seed = QUANT_CONFIG.propSimulation.seed
): PropDistribution {
  assertFinitePositive(mean, "mean");
  assertFinitePositive(dispersion, "dispersion");
  if (!Number.isFinite(line) || line < 0)
    throw new Error("line must be non-negative");
  if (!Number.isInteger(n) || n < 100)
    throw new Error("n must be an integer >= 100");
  const random = mulberry32(seed);
  const samples: number[] = [];
  let over = 0;
  let under = 0;
  let push = 0;
  let total = 0;
  for (let i = 0; i < n; i += 1) {
    const lambda = gammaSample(dispersion, random) * (mean / dispersion);
    const value = poissonSample(lambda, random);
    samples.push(value);
    total += value;
    if (value > line) over += 1;
    else if (value < line) under += 1;
    else push += 1;
  }
  samples.sort((a, b) => a - b);
  return {
    mean: total / n,
    median: samples[Math.floor(n / 2)],
    pOver: over / n,
    pUnder: under / n,
    pPush: push / n,
    nSims: n,
    seed,
  };
}

export function isFresh(snapshotAt: string, now = Date.now()): boolean {
  const timestamp = Date.parse(snapshotAt);
  return (
    Number.isFinite(timestamp) &&
    now - timestamp <= QUANT_CONFIG.maxAgeSeconds * 1000 &&
    timestamp <= now
  );
}

export function getPropGates(
  input: PropPriceInput,
  now = Date.now()
): GateState {
  const open: string[] = [];
  const cleared: string[] = [];
  if (!isFresh(input.snapshotAt, now)) open.push("stale_market_snapshot");
  else cleared.push("fresh_market_snapshot");
  if (!input.playerAvailable) open.push("player_unavailable_or_unverified");
  else cleared.push("player_available");
  if (!input.roleConfirmed) open.push("role_or_minutes_unconfirmed");
  else cleared.push("role_confirmed");
  if (!input.lineupConfirmed) open.push("lineup_not_confirmed");
  else cleared.push("lineup_confirmed");
  if (input.depth !== undefined && input.depth < QUANT_CONFIG.minDepth)
    open.push("insufficient_market_depth");
  else if (input.depth !== undefined) cleared.push("market_depth");
  if (input.sport === "nhl") {
    if (input.starterConfirmed) cleared.push("starting_goalie_confirmed");
    else open.push("starting_goalie_unconfirmed");
  }
  if (input.sport === "mlb") {
    if (input.weatherConfirmed) cleared.push("weather_confirmed");
    else open.push("weather_unconfirmed");
    if (input.umpireConfirmed) cleared.push("umpire_confirmed");
    else open.push("umpire_unconfirmed");
  }
  return { open, cleared };
}

export function priceCountProp(input: PropPriceInput): PropPriceOutput {
  if (!Number.isFinite(input.odds) || input.odds === 0)
    throw new Error("odds must be a finite non-zero American price");
  const gates = getPropGates(input);
  const prop = simulateCountProp(input.mean, input.dispersion, input.line);
  const modelProbability = input.line % 1 === 0 ? prop.pOver : prop.pOver;
  const fairProbability =
    input.underOdds === undefined
      ? modelProbability
      : devig([input.odds, input.underOdds])[0];
  const evPct = expectedValue(modelProbability, input.odds);
  const confidence = Math.max(0, 100 - gates.open.length * 15);
  const stakePctBankroll =
    Math.min(
      kellyFraction(modelProbability, input.odds, QUANT_CONFIG.kellyScale.prop),
      QUANT_CONFIG.stakeCapPct.prop / 100
    ) * 100;
  const threshold = QUANT_CONFIG.minEvPct.prop;
  if (gates.open.length > 0) {
    return {
      tier: "WATCH",
      confidence,
      fairProbability,
      fairMethod: "negative_binomial_monte_carlo",
      evPct,
      stakePctBankroll: 0,
      prop,
      gates,
      reason:
        "A required availability, role, lineup, freshness, or sport gate is open.",
    };
  }
  if (evPct < threshold || confidence < QUANT_CONFIG.minConfidence) {
    return {
      tier: "PASS",
      confidence,
      fairProbability,
      fairMethod: "negative_binomial_monte_carlo",
      evPct,
      stakePctBankroll: 0,
      prop,
      gates,
      reason:
        evPct < threshold
          ? "EV below configured player-prop threshold."
          : "Confidence below configured minimum.",
    };
  }
  return {
    tier: "PLAY",
    confidence,
    fairProbability,
    fairMethod: "negative_binomial_monte_carlo",
    evPct,
    stakePctBankroll,
    prop,
    gates,
  };
}

export function executableDecimal(american: number): number {
  return americanToDecimal(american);
}

export function impliedProbability(american: number): number {
  return americanToImplied(american);
}
