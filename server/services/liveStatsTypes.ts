export type LiveGameStatus =
  "scheduled" | "in_progress" | "final" | "postponed";

export type LivePlayerState = {
  eventId: string;
  teamId: string;
  playerId: string;
  playerName: string;
  status: "active" | "inactive" | "questionable" | "unknown";
  period: number;
  clockSeconds: number;
  minutes: number;
  points: number;
  rebounds: number;
  assists: number;
  threes: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fouls: number;
  updatedAt: string;
};

export type LiveGameState = {
  eventId: string;
  sport: "nba";
  homeTeam: string;
  awayTeam: string;
  status: LiveGameStatus;
  period: number;
  clockSeconds: number;
  homeScore: number;
  awayScore: number;
  startTime: string;
  updatedAt: string;
  players: LivePlayerState[];
};

export type LivePropMarket = {
  eventId: string;
  sportsbook: string;
  market: string;
  playerName: string;
  side: "Over" | "Under";
  line: number;
  americanOdds: number;
  updatedAt: string;
  suspended?: boolean;
};

export type QuotaSnapshot = {
  remaining?: number;
  used?: number;
  lastCost?: number;
  retryAfterMs?: number;
  nextAllowedAt?: string;
};

export type ProviderStatus =
  | "ready"
  | "missing_configuration"
  | "healthy"
  | "rate_limited"
  | "quota_exhausted"
  | "error";

export type ProviderMetrics = {
  provider: string;
  configured: boolean;
  status: ProviderStatus;
  requestCount: number;
  successCount: number;
  errorCount: number;
  rateLimitCount: number;
  lastRequestAt?: string;
  lastSuccessAt?: string;
  lastError?: string;
  lastLatencyMs?: number;
  quota?: QuotaSnapshot;
};

export type LiveEventIdMapping = {
  sourceEventId: string;
  providerEventId: string;
};

export type LiveStatsProvider = {
  getLiveGames(): Promise<LiveGameState[]>;
  getMetrics?(): ProviderMetrics;
};

export type LiveOddsProvider = {
  getLiveProps(input: {
    eventIds: string[];
    markets: string[];
  }): Promise<LivePropMarket[]>;
  resolveEventIds?(games: LiveGameState[]): Promise<LiveEventIdMapping[]>;
  getQuotaSnapshot?(): QuotaSnapshot | undefined;
  getMetrics?(): ProviderMetrics;
};

export type LiveScanResult = {
  retrievedAt: string;
  games: LiveGameState[];
  props: LivePropMarket[];
  excludedEventIds: string[];
  quota?: QuotaSnapshot;
  diagnostics?: {
    statsError?: string;
    oddsError?: string;
    mappedEventCount?: number;
  };
};

export type LiveCoordinatorStatus = {
  status: "idle" | "ready" | "degraded" | "error";
  retrievedAt?: string;
  lastPollAt?: string;
  nextPollAt?: string;
  cacheHits: number;
  cacheMisses: number;
  inFlight: boolean;
  pollCount: number;
  freshGameCount: number;
  freshPropCount: number;
  excludedEventCount: number;
  configuredMarkets: string[];
  statsProvider: ProviderMetrics;
  oddsProvider: ProviderMetrics;
  quota?: QuotaSnapshot;
  lastError?: string;
};
