import type {
  LiveGameState,
  LivePlayerState,
  LiveStatsProvider,
  ProviderMetrics,
} from "./liveStatsTypes";

const LIVE_BOX_SCORES_URL = "https://api.balldontlie.io/v1/box_scores/live";

type FetchLike = typeof fetch;

type RawPlayer = {
  min?: string | null;
  pts?: number | null;
  reb?: number | null;
  ast?: number | null;
  fg3m?: number | null;
  stl?: number | null;
  blk?: number | null;
  turnover?: number | null;
  pf?: number | null;
  player?: {
    id?: number | string;
    first_name?: string;
    last_name?: string;
    name?: string;
  };
};

type RawTeam = {
  team?: {
    id?: number | string;
    full_name?: string;
    abbreviation?: string;
  };
  players?: RawPlayer[];
};

type RawBoxScore = {
  id?: number | string;
  game?: { id?: number | string };
  date?: string;
  status?: string;
  status_state?: string;
  period?: number;
  time?: string;
  home_team_score?: number;
  visitor_team_score?: number;
  home_team?: RawTeam;
  visitor_team?: RawTeam;
};

type LiveBoxScorePayload = { data?: RawBoxScore[] } | RawBoxScore[];

function finite(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function parseMinutes(value: string | null | undefined): number {
  if (!value) return 0;
  const [minutes, seconds] = value.split(":").map(Number);
  if (!Number.isFinite(minutes)) return 0;
  return minutes + (Number.isFinite(seconds) ? seconds / 60 : 0);
}

function parseClockSeconds(value: string | null | undefined): number {
  if (!value) return 0;
  const match = value.match(/^(\d+):(\d{1,2})$/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

function normalizeStatus(value: string | undefined): LiveGameState["status"] {
  const status = (value ?? "").toLowerCase();
  if (status === "in_progress" || status === "halftime" || status === "live") {
    return "in_progress";
  }
  if (status === "final" || status === "completed") return "final";
  if (status.includes("postponed")) return "postponed";
  return "scheduled";
}

function playerName(player: RawPlayer): string {
  const direct = player.player?.name?.trim();
  if (direct) return direct;
  return [player.player?.first_name, player.player?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
}

function normalizePlayers(
  eventId: string,
  team: RawTeam | undefined,
  period: number,
  updatedAt: string
): LivePlayerState[] {
  const teamId = String(team?.team?.id ?? "");
  const players = Array.isArray(team?.players) ? team.players : [];
  return players
    .map((player): LivePlayerState | null => {
      const minutes = parseMinutes(player.min);
      const name = playerName(player);
      const playerId = String(player.player?.id ?? "");
      if (!name || !playerId) return null;
      return {
        eventId,
        teamId,
        playerId,
        playerName: name,
        // BALLDONTLIE does not classify DNP/inactive players. A returned row
        // with minutes is active; otherwise we remain unknown and never infer
        // inactive from a missing/zero row.
        status: minutes > 0 ? "active" : "unknown",
        period,
        clockSeconds: 0,
        minutes,
        points: finite(player.pts),
        rebounds: finite(player.reb),
        assists: finite(player.ast),
        threes: finite(player.fg3m),
        steals: finite(player.stl),
        blocks: finite(player.blk),
        turnovers: finite(player.turnover),
        fouls: finite(player.pf),
        updatedAt,
      };
    })
    .filter((player): player is LivePlayerState => player !== null);
}

function normalizeGame(
  raw: RawBoxScore,
  updatedAt: string
): LiveGameState | null {
  const eventId = String(raw.id ?? raw.game?.id ?? "");
  const homeTeam = raw.home_team?.team;
  const awayTeam = raw.visitor_team?.team;
  if (!eventId || !homeTeam || !awayTeam) return null;

  const status = normalizeStatus(raw.status_state ?? raw.status);
  const period = Math.max(0, Math.trunc(finite(raw.period)));
  const players = [
    ...normalizePlayers(eventId, raw.home_team, period, updatedAt),
    ...normalizePlayers(eventId, raw.visitor_team, period, updatedAt),
  ];

  return {
    eventId,
    sport: "nba",
    homeTeam: String(homeTeam.full_name ?? homeTeam.abbreviation ?? ""),
    awayTeam: String(awayTeam.full_name ?? awayTeam.abbreviation ?? ""),
    status,
    period,
    clockSeconds: parseClockSeconds(raw.time),
    homeScore: finite(raw.home_team_score),
    awayScore: finite(raw.visitor_team_score),
    startTime: raw.date
      ? new Date(`${raw.date}T00:00:00Z`).toISOString()
      : updatedAt,
    updatedAt,
    players,
  };
}

export class BallDontLieLiveStatsProvider implements LiveStatsProvider {
  private metrics: ProviderMetrics = {
    provider: "BALLDONTLIE",
    configured: Boolean(process.env.BALLDONTLIE_API_KEY),
    status: process.env.BALLDONTLIE_API_KEY ? "ready" : "missing_configuration",
    requestCount: 0,
    successCount: 0,
    errorCount: 0,
    rateLimitCount: 0,
  };

  constructor(
    private readonly fetchImpl: FetchLike = fetch,
    private readonly now: () => number = Date.now
  ) {}

  async getLiveGames(): Promise<LiveGameState[]> {
    const apiKey = process.env.BALLDONTLIE_API_KEY;
    if (!apiKey) {
      this.metrics.status = "missing_configuration";
      return [];
    }

    const startedAt = this.now();
    this.metrics.requestCount += 1;
    this.metrics.lastRequestAt = new Date(startedAt).toISOString();
    try {
      const response = await this.fetchImpl(LIVE_BOX_SCORES_URL, {
        headers: { Accept: "application/json", Authorization: apiKey },
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        if (response.status === 429) this.metrics.rateLimitCount += 1;
        this.metrics.status =
          response.status === 429 ? "rate_limited" : "error";
        throw new Error(
          `BALLDONTLIE live box scores returned HTTP ${response.status}`
        );
      }
      const payload = (await response.json()) as LiveBoxScorePayload;
      const rows = Array.isArray(payload) ? payload : (payload.data ?? []);
      const updatedAt = new Date(this.now()).toISOString();
      const games = rows
        .map(row => normalizeGame(row, updatedAt))
        .filter((game): game is LiveGameState => game !== null);
      this.metrics.status = "healthy";
      this.metrics.successCount += 1;
      this.metrics.lastSuccessAt = updatedAt;
      this.metrics.lastLatencyMs = this.now() - startedAt;
      return games;
    } catch (error) {
      this.metrics.errorCount += 1;
      this.metrics.lastError =
        error instanceof Error ? error.message : "Provider request failed";
      if (this.metrics.status !== "rate_limited") this.metrics.status = "error";
      throw error;
    }
  }

  getMetrics(): ProviderMetrics {
    return { ...this.metrics };
  }
}
