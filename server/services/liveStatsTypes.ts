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
};

export type LiveStatsProvider = {
  getLiveGames(): Promise<LiveGameState[]>;
};

export type LiveOddsProvider = {
  getLiveProps(input: {
    eventIds: string[];
    markets: string[];
  }): Promise<LivePropMarket[]>;
  getQuotaSnapshot?(): QuotaSnapshot;
};

export type LiveScanResult = {
  retrievedAt: string;
  games: LiveGameState[];
  props: LivePropMarket[];
  excludedEventIds: string[];
  quota?: QuotaSnapshot;
};
