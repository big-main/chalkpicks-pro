import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import Navbar from "@/components/Navbar";
import { Paywall } from "@/components/Paywall";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip as InfoTooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Activity,
  Search,
  TrendingUp,
  AlertTriangle,
  Users,
  BarChart3,
  Database,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const SPORTS = [
  { key: "nfl", name: "NFL", icon: "🏈" },
  { key: "nba", name: "NBA", icon: "🏀" },
  { key: "ncaaf", name: "NCAAF", icon: "🏟️" },
  { key: "mlb", name: "MLB", icon: "⚾" },
  { key: "nhl", name: "NHL", icon: "🏒" },
  { key: "soccer", name: "Soccer", icon: "⚽" },
];

export default function Stats() {
  const { data: subscription } = trpc.subscription.mySubscription.useQuery();
  const [sport, setSport] = useState("nfl");
  const [search, setSearch] = useState("");
  const [providerSearch, setProviderSearch] = useState("");
  const [providerSort, setProviderSort] = useState<
    "start_asc" | "start_desc" | "matchup" | "status"
  >("start_asc");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const hasPremiumAccess =
    subscription?.isActive &&
    (subscription?.tier === "daily" ||
      subscription?.tier === "monthly" ||
      subscription?.tier === "yearly");
  const { data: platformStats } = trpc.stats.platformStats.useQuery();
  const providerYear = new Date().getUTCFullYear();
  const providerDate = new Date().toISOString().slice(0, 10);
  const { data: cfbdGames, isLoading: cfbdLoading } =
    trpc.stats.collegeFootballGames.useQuery(
      { year: providerYear },
      {
        enabled: hasPremiumAccess && sport === "ncaaf",
        staleTime: 10 * 60_000,
        retry: false,
      }
    );
  const { data: nbaProviderGames, isLoading: nbaProviderLoading } =
    trpc.stats.nbaProviderGames.useQuery(
      { date: providerDate },
      {
        enabled: hasPremiumAccess && sport === "nba",
        staleTime: 2 * 60_000,
        retry: false,
      }
    );

  const { data: liveGames, isLoading: gamesLoading } =
    trpc.stats.liveGames.useQuery(
      { sportKey: sport },
      { enabled: hasPremiumAccess, staleTime: 15_000, refetchInterval: 30_000 }
    );
  const { data: players, isLoading: playersLoading } =
    trpc.stats.topPlayers.useQuery(
      { sportKey: sport, limit: 12 },
      { enabled: hasPremiumAccess, staleTime: 15_000, refetchInterval: 30_000 }
    );
  const { data: injuries, isLoading: injuriesLoading } = trpc.stats.injuryReport.useQuery(
    { sportKey: sport },
    { enabled: hasPremiumAccess, staleTime: 15_000, refetchInterval: 30_000 }
  );
    );
  const { data: injuries, isLoading: injuriesLoading } =
    trpc.stats.injuryReport.useQuery(
      { sportKey: sport },
      { enabled: hasPremiumAccess, staleTime: 15_000, refetchInterval: 30_000 }
    );

  if (!hasPremiumAccess) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="page-top">
          <div className="border-b border-border/50 bg-card/30">
            <div className="container py-10">
              <div className="mb-6">
                <h1 className="font-display text-4xl tracking-wider">
                  PLATFORM <span className="text-gold-gradient">STATS</span>
                </h1>
                <p className="text-muted-foreground text-sm mt-1">
                  Real numbers from our public pick ledger — no estimates
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
                {[
                  {
                    label: "Total Picks",
                    value: platformStats?.totalPicks ?? "—",
                    icon: "🎯",
                  },
                  {
                    label: "Win Rate",
                    value: platformStats?.winRate ?? "—",
                    icon: "📈",
                  },
                  {
                    label: "Ledger Entries",
                    value: platformStats?.ledgerEntries ?? "—",
                    icon: "🔒",
                  },
                  {
                    label: "Members",
                    value: platformStats?.members ?? "—",
                    icon: "👥",
                  },
                ].map(stat => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-border/50 bg-card p-4 text-center"
                  >
                    <div className="text-2xl mb-1">{stat.icon}</div>
                    <div className="text-2xl font-bold text-foreground">
                      {stat.value}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
              {platformStats?.sportStats &&
                platformStats.sportStats.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                    {platformStats.sportStats.map((s: any) => (
                      <div
                        key={s.label}
                        className="rounded-lg border border-border/50 bg-card/50 p-3"
                      >
                        <div className="font-semibold text-sm">{s.label}</div>
                        <div className="text-lg font-bold text-green-400">
                          {s.winRate}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {s.games} picks
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              <div className="text-xs text-muted-foreground">
                All picks are hash-locked before game time.{" "}
                <a href="/verify" className="text-primary underline">
                  Verify any pick →
                </a>
              </div>
            </div>
          </div>
          <Paywall
            tier="daily"
            title="Live Stats"
            description="Real-time game scores, odds, and player statistics"
          />
        </div>
      </div>
    );
  }

  const filteredPlayers = players?.filter(
    (p: any) =>
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.team.toLowerCase().includes(search.toLowerCase())
  );

  // Show only observed scores from the selected sport's live feed.
  // Historical trend and odds-movement charts stay empty until timestamped
  // history is available from a real data source.
  const teamTrends =
    liveGames
      ?.filter(
        (game: any) =>
          game.homeScore !== null &&
          game.homeScore !== undefined &&
          Number.isFinite(Number(game.homeScore))
      )
      .slice(0, 6)
      .map((game: any) => ({
        team: String(game.homeTeam ?? "Home").split(" ").pop(),
        score: Number(game.homeScore),
      })) ?? [];
  const providerGames =
    sport === "ncaaf"
      ? (cfbdGames?.data ?? [])
      : sport === "nba"
        ? (nbaProviderGames?.data ?? [])
        : [];
  const activeProviderFeed = sport === "ncaaf" ? cfbdGames : nbaProviderGames;
  const providerFeedIsStale = Boolean(
    activeProviderFeed?.available &&
      Date.parse(activeProviderFeed.freshUntil) <= now
  );
  const filteredProviderGames = providerGames
    .filter((game: any) => {
      const query = providerSearch.trim().toLowerCase();
      return (
        !query ||
        `${game.awayTeam} ${game.homeTeam} ${game.status}`
          .toLowerCase()
          .includes(query)
      );
    })
    .sort((a: any, b: any) => {
      if (providerSort === "matchup") {
        return `${a.awayTeam} ${a.homeTeam}`.localeCompare(
          `${b.awayTeam} ${b.homeTeam}`
        );
      }
      if (providerSort === "status") return a.status.localeCompare(b.status);
      const left = a.startTime ? new Date(a.startTime).getTime() : 0;
      const right = b.startTime ? new Date(b.startTime).getTime() : 0;
      return providerSort === "start_desc" ? right - left : left - right;
    });

  // Use only observable values. Historical odds and totals require time-series
  // and graded outcomes; do not simulate either from the current live snapshot.
  const teamTrends = (liveGames ?? [])
    .filter(
      (game: any) =>
        game.homeScore !== null &&
        game.homeScore !== undefined &&
        Number.isFinite(Number(game.homeScore))
    )
    .slice(0, 8)
    .map((game: any) => ({
      team: String(game.homeTeam ?? "Home")
        .split(" ")
        .pop(),
      score: Number(game.homeScore),
    }));

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-16">
        {/* Header */}
        <div className="border-b border-border/50 bg-card/30">
          <div className="container py-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <Badge className="mb-2 badge-pending border-0 text-xs flex items-center gap-1 w-fit">
                  <span className="w-1.5 h-1.5 bg-accent rounded-full animate-pulse" />
                  Live Data
                </Badge>
                <h1 className="font-display text-4xl tracking-wider">
                  STATS & <span className="text-gold-gradient">ANALYTICS</span>
                </h1>
                <p className="text-muted-foreground text-sm mt-1">
                  Real-time player stats, team performance, and matchup data
                </p>
              </div>
              <Select value={sport} onValueChange={setSport}>
                <SelectTrigger className="w-36 h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SPORTS.map(s => (
                    <SelectItem key={s.key} value={s.key}>
                      {s.icon} {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="container py-6">
          {/* Quick Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {[
              {
                label: "Live Games",
                value: gamesLoading
                  ? "…"
                  : (liveGames?.filter((g: any) => g.status === "live").length ?? 0),
                  : (liveGames?.filter((g: any) => g.status === "live")
                      .length ?? 0),
                sub: "In progress",
              },
              {
                label: "Players in Feed",
                value: playersLoading ? "…" : (players?.length ?? 0),
                sub: "Top-player results for selected sport",
                sub: "Returned for selected sport",
              },
              {
                label: "Injury Reports",
                value: injuriesLoading ? "…" : (injuries?.length ?? 0),
                sub: "Returned by current feed",
              },
              {
                label: "Games With Scores",
                value:
                  liveGames?.filter(
                    (game: any) =>
                      game.homeScore !== null &&
                      game.homeScore !== undefined &&
                      game.awayScore !== null &&
                      game.awayScore !== undefined
                  ).length ?? 0,
                value: gamesLoading
                  ? "…"
                  : (liveGames?.filter(
                      (game: any) =>
                        game.homeScore !== null &&
                        game.homeScore !== undefined &&
                        game.awayScore !== null &&
                        game.awayScore !== undefined
                    ).length ?? 0),
                sub: "Current feed snapshot",
              },
            ].map(stat => (
              <Card key={stat.label} className="bg-card border-border">
                <CardContent className="p-4">
                  <div className="text-xs text-muted-foreground mb-1">
                    {stat.label}
                  </div>
                  <div className="font-display text-2xl text-foreground">
                    {stat.value}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {stat.sub}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Tabs defaultValue="players">
            <TabsList className="mb-6 bg-secondary">
              <TabsTrigger
                value="players"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Users className="w-3.5 h-3.5 mr-1.5" /> Players
              </TabsTrigger>
              <TabsTrigger
                value="games"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Activity className="w-3.5 h-3.5 mr-1.5" /> Live Games
              </TabsTrigger>
              <TabsTrigger
                value="injuries"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <AlertTriangle className="w-3.5 h-3.5 mr-1.5" /> Injuries
              </TabsTrigger>
              <TabsTrigger
                value="trends"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <BarChart3 className="w-3.5 h-3.5 mr-1.5" /> Trends
              </TabsTrigger>
              {(sport === "nba" || sport === "ncaaf") && (
                <TabsTrigger
                  value="provider"
                  className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                >
                  <Database className="w-3.5 h-3.5 mr-1.5" /> Provider Data
                </TabsTrigger>
              )}
            </TabsList>

            {/* Players */}
            <TabsContent value="players">
              <div className="flex items-center gap-3 mb-4">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search players..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-9 h-9 text-sm"
                  />
                </div>
              </div>
              {playersLoading ? (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="skeleton h-32 rounded-xl" />
                  ))}
                </div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredPlayers?.map((player: any) => (
                    <Card
                      key={player.id}
                      className="bg-card border-border card-hover"
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-lg flex-shrink-0">
                            {sport === "nfl"
                              ? "🏈"
                              : sport === "nba"
                                ? "🏀"
                                : sport === "mlb"
                                  ? "⚾"
                                  : "🏒"}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-semibold text-foreground text-sm truncate">
                                {player.name}
                              </div>
                              <Badge
                                className={`text-xs flex-shrink-0 border-0 capitalize ${
                                  player.status === "active"
                                    ? "badge-win"
                                    : player.status === "injured"
                                      ? "badge-loss"
                                      : "badge-pending"
                                }`}
                              >
                                {player.status}
                              </Badge>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {player.team} · {player.position}
                            </div>
                            <div className="flex items-center gap-1 mt-0.5">
                              <TrendingUp
                                className={`w-3 h-3 ${
                                  player.trend === "up"
                                    ? "text-accent"
                                    : player.trend === "down"
                                      ? "text-brand-red rotate-180"
                                      : "text-muted-foreground"
                                }`}
                              />
                              <span
                                className={`text-xs ${
                                  player.trend === "up"
                                    ? "text-accent"
                                    : player.trend === "down"
                                      ? "text-brand-red"
                                      : "text-muted-foreground"
                                }`}
                              >
                                {player.trend}
                              </span>
                            </div>
                            {player.stats && (
                              <div className="mt-2 grid grid-cols-3 gap-1">
                                {Object.entries(
                                  player.stats as Record<string, any>
                                )
                                  .slice(0, 3)
                                  .map(([k, v]) => (
                                    <div
                                      key={k}
                                      className="text-center bg-secondary/50 rounded p-1"
                                    >
                                      <div className="font-bold text-xs text-foreground">
                                        {String(v)}
                                      </div>
                                      <div className="text-xs text-muted-foreground uppercase">
                                        {k.slice(0, 4)}
                                      </div>
                                    </div>
                                  ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Live Games */}
            <TabsContent value="games">
              {gamesLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="skeleton h-20 rounded-xl" />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {liveGames?.map((game: any) => (
                    <Card key={game.id} className="bg-card border-border">
                      <CardContent className="p-5">
                        <div className="flex items-center justify-between flex-wrap gap-4">
                          <div className="flex items-center gap-6">
                            <div className="text-center min-w-[80px]">
                              <div className="text-xs text-muted-foreground mb-1">
                                {game.awayTeam}
                              </div>
                              <div className="font-display text-3xl text-foreground">
                                {game.awayScore ?? "-"}
                              </div>
                            </div>
                            <div className="text-center">
                              <div className="text-muted-foreground text-sm font-bold">
                                @
                              </div>
                              {game.status === "live" && (
                                <div className="text-xs text-accent font-medium mt-0.5">
                                  {(game.quarter ?? game.period ?? game.minute)
                                    ? `${game.quarter ?? game.period ?? game.minute + "'"} ${game.timeLeft ?? ""}`
                                    : "LIVE"}
                                </div>
                              )}
                              {game.status === "scheduled" && (
                                <div className="text-xs text-muted-foreground mt-0.5">
                                  {game.gameTime}
                                </div>
                              )}
                            </div>
                            <div className="text-center min-w-[80px]">
                              <div className="text-xs text-muted-foreground mb-1">
                                {game.homeTeam}
                              </div>
                              <div className="font-display text-3xl text-foreground">
                                {game.homeScore ?? "-"}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <Badge
                              className={`text-xs border-0 capitalize ${
                                game.status === "final"
                                  ? "badge-win"
                                  : game.status === "live"
                                    ? "badge-pending"
                                    : "bg-secondary text-muted-foreground"
                              }`}
                            >
                              {game.status}
                            </Badge>
                            <div className="text-xs text-muted-foreground">
                              {game.venue}
                            </div>
                            <div className="flex gap-3 text-xs text-muted-foreground">
                              {game.overUnder && (
                                <span>O/U: {game.overUnder}</span>
                              )}
                              {game.spread && (
                                <span>
                                  Spread:{" "}
                                  {game.spread > 0
                                    ? `+${game.spread}`
                                    : game.spread}
                                </span>
                              )}
                              <span>
                                ML:{" "}
                                {game.homeMoneyline > 0
                                  ? `+${game.homeMoneyline}`
                                  : game.homeMoneyline}
                              </span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Injuries */}
            <TabsContent value="injuries">
              <div className="space-y-3">
                {injuries?.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground">
                    No injury reports for this sport.
                  </div>
                )}
                {injuries?.map((inj: any, i: number) => (
                  <Card key={i} className="bg-card border-border">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between flex-wrap gap-3">
                        <div className="flex items-center gap-3">
                          <AlertTriangle
                            className={`w-4 h-4 flex-shrink-0 ${
                              inj.status === "Out"
                                ? "text-brand-red"
                                : inj.status === "Questionable"
                                  ? "text-brand-gold"
                                  : "text-orange-400"
                            }`}
                          />
                          <div>
                            <div className="font-semibold text-foreground text-sm">
                              {inj.player}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {inj.team} · {inj.position}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-xs text-muted-foreground">
                            {inj.injury}
                          </div>
                          <Badge
                            className={`text-xs border-0 ${
                              inj.status === "Out"
                                ? "badge-loss"
                                : inj.status === "Questionable"
                                  ? "badge-pending"
                                  : "badge-win"
                            }`}
                          >
                            {inj.status}
                          </Badge>
                          <div className="text-xs text-muted-foreground">
                            {inj.updatedAt}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            {(sport === "nba" || sport === "ncaaf") && (
              <TabsContent value="provider">
                <Card className="bg-card border-border">
                  <CardHeader>
                    <CardTitle className="text-base">
                      {sport === "nba" ? "NBA" : "NCAAF"} provider game feed
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      Source-verified records with no synthetic scores or
                      fallback rows.
                    </p>
                    {activeProviderFeed?.available && (
                      <InfoTooltip>
                        <TooltipTrigger asChild>
                          <div
                            tabIndex={0}
                            className={`mt-3 cursor-help rounded-lg border px-3 py-2 text-xs ${
                              providerFeedIsStale
                                ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                            }`}
                          >
                            <span className="font-semibold">
                              {providerFeedIsStale
                                ? "Stale snapshot"
                                : "Fresh snapshot"}
                            </span>
                            {" · "}
                            Retrieved{" "}
                            {new Date(
                              activeProviderFeed.fetchedAt
                            ).toLocaleTimeString()}
                            {" · "}
                            Cache freshness window ends{" "}
                            {new Date(
                              activeProviderFeed.freshUntil
                            ).toLocaleTimeString()}
                          </div>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-sm space-y-1">
                          <p className="font-semibold">
                            {activeProviderFeed.provider} source details
                          </p>
                          <p>
                            Last update:{" "}
                            {new Date(
                              activeProviderFeed.fetchedAt
                            ).toISOString()}
                          </p>
                          <p>
                            Fresh until:{" "}
                            {new Date(
                              activeProviderFeed.freshUntil
                            ).toISOString()}
                          </p>
                          <p>
                            Cache window:{" "}
                            {Math.round(activeProviderFeed.cacheTtlMs / 60_000)}{" "}
                            minutes
                          </p>
                          <p className="break-all">
                            Source: {activeProviderFeed.sourceUrl}
                          </p>
                        </TooltipContent>
                      </InfoTooltip>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-col gap-3 mb-4 sm:flex-row">
                      <Input
                        value={providerSearch}
                        onChange={event =>
                          setProviderSearch(event.target.value)
                        }
                        placeholder="Search team or status..."
                        className="h-9 sm:max-w-sm"
                      />
                      <Select
                        value={providerSort}
                        onValueChange={value =>
                          setProviderSort(value as typeof providerSort)
                        }
                      >
                        <SelectTrigger className="h-9 sm:w-48">
                          <SelectValue placeholder="Sort games" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="start_asc">
                            Start time: earliest
                          </SelectItem>
                          <SelectItem value="start_desc">
                            Start time: latest
                          </SelectItem>
                          <SelectItem value="matchup">Matchup: A–Z</SelectItem>
                          <SelectItem value="status">Status: A–Z</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {(sport === "ncaaf" ? cfbdLoading : nbaProviderLoading) ? (
                      <div className="py-10 text-center text-sm text-muted-foreground">
                        Loading provider games…
                      </div>
                    ) : !activeProviderFeed?.available ? (
                      <div className="py-10 text-center text-sm text-muted-foreground">
                        {activeProviderFeed?.reason ??
                          "This provider is unavailable. No synthetic games are shown."}
                      </div>
                    ) : filteredProviderGames.length > 0 ? (
                      <div className="space-y-2">
                        {filteredProviderGames.slice(0, 50).map((game: any) => (
                          <div
                            key={`${game.provider}-${game.id}`}
                            className="flex flex-col gap-2 rounded-lg border border-border/70 bg-secondary/20 p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <div className="font-medium text-sm text-foreground">
                                {game.awayTeam} @ {game.homeTeam}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {game.startTime
                                  ? new Date(game.startTime).toLocaleString()
                                  : "Time unavailable"}{" "}
                                · {game.provider}
                              </div>
                            </div>
                            <div className="text-right text-xs text-muted-foreground">
                              <div className="capitalize">{game.status}</div>
                              <div>
                                {game.awayScore ?? "—"} -{" "}
                                {game.homeScore ?? "—"}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-10 text-center text-sm text-muted-foreground">
                        No provider games match the current filter.
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            {/* Trends and market history */}
            <TabsContent value="trends">
              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="bg-card border-border">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Live Home-Score Snapshot
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      Observed scores returned for the selected sport.
                    </p>
                  </CardHeader>
                  <CardContent>
                    {teamTrends.length > 0 ? (
                      <ResponsiveContainer width="100%" height={250}>
                      <BarChart data={teamTrends}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="oklch(0.22 0.015 260)"
                        />
                        <XAxis
                          dataKey="team"
                          tick={{ fill: "oklch(0.55 0.02 260)", fontSize: 11 }}
                        />
                        <YAxis
                          tick={{ fill: "oklch(0.55 0.02 260)", fontSize: 11 }}
                        />
                        <Tooltip
                          contentStyle={{
                            background: "oklch(0.12 0.015 260)",
                            border: "1px solid oklch(0.22 0.015 260)",
                            borderRadius: "8px",
                          }}
                        />
                        <Bar
                          dataKey="score"
                          fill="oklch(0.78 0.18 85)"
                          radius={[4, 4, 0, 0]}
                          name="Home Score"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                    ) : (
                      <div className="min-h-[250px] flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-secondary/30 px-6 text-center">
                        <Activity className="h-8 w-8 text-muted-foreground mb-3" />
                        <p className="font-medium text-foreground">No live scores in the current feed</p>
                        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                          Score snapshots will appear when live games are returned for the selected sport.
                        <BarChart data={teamTrends}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="oklch(0.22 0.015 260)"
                          />
                          <XAxis
                            dataKey="team"
                            tick={{
                              fill: "oklch(0.55 0.02 260)",
                              fontSize: 11,
                            }}
                          />
                          <YAxis
                            tick={{
                              fill: "oklch(0.55 0.02 260)",
                              fontSize: 11,
                            }}
                          />
                          <Tooltip
                            contentStyle={{
                              background: "oklch(0.12 0.015 260)",
                              border: "1px solid oklch(0.22 0.015 260)",
                              borderRadius: "8px",
                            }}
                            formatter={(value: number) => [value, "Home score"]}
                          />
                          <Bar
                            dataKey="score"
                            fill="oklch(0.78 0.18 85)"
                            radius={[4, 4, 0, 0]}
                            name="Home score"
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="min-h-[250px] flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-secondary/30 px-6 text-center">
                        <Activity className="h-8 w-8 text-muted-foreground mb-3" />
                        <p className="font-medium text-foreground">
                          {gamesLoading
                            ? "Loading live scores…"
                            : "No live scores in this feed"}
                        </p>
                        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                          Observed score snapshots appear here when live games
                          return score data for the selected sport.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
                <Card className="bg-card border-border">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Historical Odds Movement</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="min-h-[250px] flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-secondary/30 px-6 text-center">
                      <Activity className="h-8 w-8 text-muted-foreground mb-3" />
                      <p className="font-medium text-foreground">No historical price series in this feed</p>
                      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                        This view only receives a current snapshot. It will not draw a price chart from estimated or synthetic points.
                      </p>
                      <a href="/line-movement" className="mt-4 text-sm font-semibold text-primary hover:underline">
                    <CardTitle className="text-base">
                      Historical Odds Movement
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      Price history requires timestamped sportsbook snapshots.
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="min-h-[250px] flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-secondary/30 px-6 text-center">
                      <TrendingUp className="h-8 w-8 text-muted-foreground mb-3" />
                      <p className="font-medium text-foreground">
                        No historical price series available
                      </p>
                      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                        This live feed returns a current view, not a complete
                        24-hour price history. Open Line Movement for available
                        market context.
                      </p>
                      <a
                        href="/line-movement"
                        className="mt-4 text-sm font-semibold text-primary hover:underline"
                      >
                        Open Line Movement →
                      </a>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-card border-border lg:col-span-2">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Historical Totals Performance</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="min-h-[200px] flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-secondary/30 px-6 text-center">
                      <BarChart3 className="h-8 w-8 text-muted-foreground mb-3" />
                      <p className="font-medium text-foreground">No graded totals sample loaded here</p>
                      <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                        Hit rates require timestamped, settled game totals. Review verified ChalkPicks results and backtests instead of relying on an unsupported estimate.
                      </p>
                      <a href="/backtesting" className="mt-4 text-sm font-semibold text-primary hover:underline">
                    <CardTitle className="text-base">
                      Historical Totals Performance
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      A graded sample is required before calculating team hit
                      rates.
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="min-h-[190px] flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-secondary/30 px-6 text-center">
                      <BarChart3 className="h-8 w-8 text-muted-foreground mb-3" />
                      <p className="font-medium text-foreground">
                        No settled totals sample is loaded here
                      </p>
                      <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                        Hit rates need completed games and graded totals. Review
                        verified results or run a backtest instead of relying on
                        a modelled percentage.
                      </p>
                      <a
                        href="/backtesting"
                        className="mt-4 text-sm font-semibold text-primary hover:underline"
                      >
                        Open Backtesting →
                      </a>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
