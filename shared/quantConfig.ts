/** Runtime configuration for the ChalkPicks quantitative engines. */
export const QUANT_CONFIG = {
  maxAgeSeconds: 120,
  steamWindowSeconds: 300,
  devigDivergencePp: 1,
  minConfidence: 80,
  minDepth: 500,
  minEvPct: { game: 2, prop: 4, sgp: 6 },
  kellyScale: { game: 0.25, prop: 0.125, sgp: 0.1 },
  stakeCapPct: { game: 2, prop: 1, sgp: 1 },
  kalshi: {
    takerRate: 0.07,
    makerRate: 0.0175,
    multiplier: 1,
    roundTo: 0.0001,
  },
  propSimulation: { trials: 10_000, seed: 7 },
} as const;

export type QuantTier = "PLAY" | "WATCH" | "PASS";

export const QUANT_DISCLAIMER =
  "Disclaimer: Informational and quantitative analytics only, not a sportsbook. Does not accept or place wagers. Must be 21+ (or legal age in your jurisdiction). Gamble responsibly — call 1-800-GAMBLER.";
