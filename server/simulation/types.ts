export type SimulationSport = "cs2" | "nba" | "nfl" | "nhl" | "mlb" | "ncaab" | "ncaaf";
export type PropSide = "over" | "under";
export type Cs2Format = "BO1" | "BO3" | "BO5";
export type Cs2PropScope = "map_1" | "map_2" | "map_3" | "maps_1_2" | "maps_1_3" | "series";
export type PropMarket = "count" | "kills" | "headshots" | "assists" | "deaths" | "points" | "rebounds" | "threes" | "shots" | "saves" | "strikeouts" | "receptions" | "fantasy_pts";

export interface SimulationPlayer {
  playerId: string;
  teamId: string;
  /** Mean for the complete requested scope, produced by the sport-specific projection layer. */
  mean: number;
  /** Gamma-Poisson shape; variance = mean + mean² / k. Null selects Poisson. */
  dispersionK: number | null;
  /** Shared game-environment loading, 0..2. Defaults to 1. */
  paceLoading?: number;
}

export interface SimulationProp {
  propId: string;
  playerId: string;
  market: PropMarket;
  line: number;
  side: PropSide;
  decimalOdds?: number | null;
  /** Optional market/scope-specific projection; defaults to the player's mean. */
  mean?: number;
  dispersionK?: number | null;
  /** Same player/market/scope shares one sampled outcome, supporting alternate lines. */
  scopeKey?: string;
  /** CS2 map scope. Required for map-specific CS2 props; defaults to series. */
  cs2Scope?: Cs2PropScope;
}

export interface SimulationSlip {
  slipId: string;
  platform: string;
  propIds: string[];
  /** Total return multiplier, including returned stake. */
  offeredMultiplier: number;
  /** Exact total-return table keyed by activeLegs:hits. */
  payoutTableByActiveAndHits?: Record<string, number>;
  /** Behavior when pushes/voids reduce the active leg count. */
  pushMode?: "refund_single" | "tier_drop" | "loss";
}

export interface Cs2MapInput {
  mapNumber: number;
  mapName: string;
  startingCtTeam: 0 | 1 | null;
  /** Team 0 round-win probabilities, conditional on side. */
  team0CtRoundWinProb: number;
  team0TRoundWinProb: number;
  team0CtPistolWinProb?: number;
  team0TPistolWinProb?: number;
  pistolConversionLogitBoost?: number;
  mapSkillVolatility?: number;
}

export interface Cs2PlayerRateInput {
  playerId: string;
  teamIndex: 0 | 1;
  /** Bayesian-shrunk kills per round, split by CT/T side. */
  ctKpr: number;
  tKpr: number;
  /** Gamma-Poisson dispersion shape; null selects Poisson. */
  killDispersionK: number | null;
  hsRate: number;
  ctApr?: number;
  tApr?: number;
  dpr?: number;
  ecoKillMultiplier?: number;
}

export interface SimulationRequest {
  requestId: string;
  sport: SimulationSport;
  trials: number;
  seed?: number;
  players: SimulationPlayer[];
  props: SimulationProp[];
  slips?: SimulationSlip[];
  /** Optional CS2 map-level model. Other sports use their sport-specific exposure/projection inputs in player.mean. */
  cs2Maps?: Cs2MapInput[];
  /** Full confirmed ten-player starting roster with side-specific Bayesian-shrunk rates. */
  cs2Format?: Cs2Format;
  cs2PlayerRates?: Cs2PlayerRateInput[];
  /** Shared match-level pace volatility; models positive same-game count correlation. */
  gamePaceVolatility?: number;
}

export interface PropSimulationResult {
  propId: string;
  playerId: string;
  market: PropMarket;
  line: number;
  side: PropSide;
  mean: number;
  median: number;
  std: number;
  p25: number;
  p75: number;
  pOver: number;
  pUnder: number;
  pPush: number;
  pSide: number;
  pBreakeven: number | null;
  straightEvPct: number | null;
}

export interface SlipSimulationResult {
  slipId: string;
  platform: string;
  propIds: string[];
  jointProbAllHit: number;
  independentProbAllHit: number;
  correlationFactor: number;
  offeredMultiplier: number;
  expectedReturn: number;
  slipEvPct: number;
  hitCountProbs: Record<string, number>;
}

export interface Cs2MapSummary {
  mapNumber: number;
  mapName: string;
  meanRounds: number;
  medianRounds: number;
  pBlowoutLe18: number;
  pCloseGe22: number;
  pOvertime: number;
  pTeam0Win: number;
  pPlayed: number;
}

export interface SimulationResponse {
  requestId: string;
  sport: SimulationSport;
  trialsRun: number;
  durationMs: number;
  props: PropSimulationResult[];
  slips: SlipSimulationResult[];
  cs2Maps: Cs2MapSummary[];
  pSeriesReachesMap3: number | null;
  pTeam0SeriesWin: number | null;
}
