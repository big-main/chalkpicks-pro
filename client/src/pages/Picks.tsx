import {
  lazy,
  Suspense,
  useState,
  useMemo,
  useEffect,
  useCallback,
} from "react";
import { formatSportLabel } from "@/lib/badges";
import { safeStorageGet, safeStorageSet } from "@/lib/safeStorage";
import { getSportBadgeClass, getTierBadgeClass } from "@/lib/badges";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Link } from "wouter";
import {
  Brain,
  Lock,
  Filter,
  RefreshCw,
  Zap,
  Sparkles,
  ArrowUpDown,
  SlidersHorizontal,
  X,
  ChevronDown,
  Bell,
  BellOff,
  Crown,
  Calendar,
  Star,
  Search,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import SharePickCard from "@/components/SharePickCard";
import PushNotificationBanner from "@/components/PushNotificationBanner";
import { GameStateWidget } from "@/components/GameStateWidget";
import { LiveOddsTicker } from "@/components/LiveOddsTicker";
import ConfidenceBar from "@/components/ConfidenceBar";

import {
  DEFAULT_FILTERS,
  dedupePickBoardRows,
  filterAndSortPickBoard,
  getPickBoardDateRange,
  sanitizePickBoardFilters,
  type DatePreset,
  type FilterState,
  type SortOption,
} from "@shared/pickBoardFilters";

const PickOrganizer = lazy(() => import("@/components/PickOrganizer"));

const PICK_TYPE_LABELS: Record<string, string> = {
  moneyline: "Moneyline",
  spread: "Spread",
  over_under: "Over/Under",
  player_prop: "Player Prop",
  parlay: "Parlay",
};

const SORT_OPTIONS = [
  { value: "confidence_desc", label: "Highest Confidence", icon: "🎯" },
  { value: "confidence_asc", label: "Lowest Confidence", icon: "🎯" },
  { value: "edge_desc", label: "Highest Edge", icon: "⚡" },
  { value: "edge_asc", label: "Lowest Edge", icon: "⚡" },
  { value: "newest", label: "Newest First", icon: "🕐" },
  { value: "oldest", label: "Oldest First", icon: "🕐" },
  { value: "odds_best", label: "Best Odds", icon: "💰" },
  { value: "game_time_asc", label: "Game Start: Soonest", icon: "🕐" },
  { value: "game_time_desc", label: "Game Start: Latest", icon: "🕐" },
];

const SPORTSBOOKS = [
  { value: "all", label: "All Books" },
  { value: "DraftKings", label: "DraftKings" },
  { value: "FanDuel", label: "FanDuel" },
  { value: "BetMGM", label: "BetMGM" },
  { value: "Caesars", label: "Caesars" },
  { value: "PointsBet", label: "PointsBet" },
  { value: "BetRivers", label: "BetRivers" },
  { value: "WynnBET", label: "WynnBET" },
  { value: "Barstool", label: "Barstool" },
];

const DATE_PRESETS: { value: DatePreset; label: string; icon: string }[] = [
  { value: "today", label: "Today", icon: "📅" },
  { value: "tomorrow", label: "Tomorrow", icon: "📅" },
  { value: "next7", label: "Next 7 Days", icon: "🗓️" },
  { value: "upcoming", label: "Today + Next 14 Days", icon: "🗓️" },
  { value: "custom", label: "Custom Range", icon: "📅" },
];

function getStoredFilters(): FilterState {
  try {
    const stored = safeStorageGet("chalkpicks_pick_filters");
    if (stored) return sanitizePickBoardFilters(JSON.parse(stored));
  } catch {}
  return { ...DEFAULT_FILTERS };
}

function storeFilters(filters: FilterState) {
  try {
    safeStorageSet(
      "chalkpicks_pick_filters",
      JSON.stringify(sanitizePickBoardFilters(filters))
    );
  } catch {}
}

// ─── Favorite Sports (localStorage) ─────────────────────────────────────────
function getStoredFavorites(): string[] {
  try {
    const stored = safeStorageGet("chalkpicks_fav_sports");
    if (stored) return JSON.parse(stored) as string[];
  } catch {}
  return [];
}
function storeFavorites(favs: string[]) {
  try {
    safeStorageSet("chalkpicks_fav_sports", JSON.stringify(favs));
  } catch {}
}

// ─── Sport Legend Descriptions ───────────────────────────────────────────────
const SPORT_LEGEND: Record<string, { color: string; desc: string }> = {
  all: { color: "#39ff14", desc: "All sports combined" },
  nfl: { color: "#60a5fa", desc: "NFL — National Football League" },
  nba: { color: "#22d3ee", desc: "NBA — National Basketball Association" },
  mlb: { color: "#34d399", desc: "MLB — Major League Baseball" },
  nhl: { color: "#f87171", desc: "NHL — National Hockey League" },
  ncaaf: { color: "#fb923c", desc: "NCAAF — College Football" },
  ncaab: { color: "#fb923c", desc: "NCAAB — College Basketball" },
  soccer: { color: "#4ade80", desc: "Soccer — EPL, MLS & international" },
  tennis: { color: "#facc15", desc: "Tennis — ATP/WTA tour events" },
  mma: { color: "#f87171", desc: "MMA/UFC — Mixed Martial Arts" },
};

function PickCard({
  pick,
  isPremiumUser,
  rank,
}: {
  pick: any;
  isPremiumUser: boolean;
  rank?: number;
}) {
  const isFreeUser = !isPremiumUser;
  const resultClass =
    pick.result === "win"
      ? "badge-win"
      : pick.result === "loss"
        ? "badge-loss"
        : pick.result === "push"
          ? "badge-push"
          : "badge-pending";
  const isTopPick = rank !== undefined && rank < 3;
  // Streak badge: show 🔥 gold badge when pick has 3+ consecutive wins
  const winStreak: number = pick.winStreak ?? 0;

  // Signal badges
  const signals: { label: string; className: string }[] = [];
  if (pick.confidenceScore >= 85)
    signals.push({ label: "HIGH MODEL CONFIDENCE", className: "signal-high-roi" });
    signals.push({
      label: "HIGH MODEL CONFIDENCE",
      className: "signal-high-roi",
    });
  if (pick.edgeScore >= 7)
    signals.push({ label: "HIGH EDGE SCORE", className: "signal-sharp" });
  if (pick.edgeScore >= 5 && pick.confidenceScore >= 75)
    signals.push({ label: "EDGE + CONFIDENCE", className: "signal-value" });

  const topPickStyle = isTopPick
    ? {
        border: "1px solid rgba(255,215,0,0.5)",
        boxShadow:
          "0 0 16px rgba(255,215,0,0.12), inset 0 0 24px rgba(255,215,0,0.03)",
      }
    : {};

  const topPickLabels = ["🥇 Top Pick", "🥈 #2 Pick", "🥉 #3 Pick"];

  if (isFreeUser) {
    return (
      <Card
        className="bg-card border-border h-full relative overflow-hidden"
        style={topPickStyle}
      >
        {isTopPick && (
          <div
            className="absolute top-0 left-0 right-0 h-0.5"
            style={{
              background:
                "linear-gradient(90deg, #ffd700, #ffb300, transparent)",
            }}
          />
        )}
        <CardContent className="p-5">
          {isTopPick && (
            <div className="flex items-center gap-1.5 mb-3">
              <Crown className="w-3.5 h-3.5" style={{ color: "#ffd700" }} />
              <span className="text-xs font-bold" style={{ color: "#ffd700" }}>
                {topPickLabels[rank!]}
              </span>
            </div>
          )}
          <div className="space-y-4">
            <div className="font-bold text-foreground text-lg leading-tight">
              {pick.recommendation}
            </div>
            <div className="text-xs text-muted-foreground">
              {pick.awayTeam} @ {pick.homeTeam}
            </div>
            <div className="p-3 bg-primary/20 border border-primary/40 rounded-lg flex items-center gap-2">
              <Lock className="w-4 h-4 text-primary flex-shrink-0" />
              <span className="text-xs text-primary font-medium">
                Upgrade to see odds, confidence & analysis
              </span>
            </div>
            <button
              onClick={() => (window.location.href = "/pricing")}
              className="w-full px-4 py-2 btn-cta text-white text-xs font-medium rounded-lg transition-colors"
            >
              GET PREMIUM ACCESS
            </button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Link href={`/picks/${pick.id}`}>
      <Card
        className="bg-card border-border card-hover cursor-pointer h-full relative overflow-hidden group"
        style={topPickStyle}
      >
        {isTopPick && (
          <div
            className="absolute top-0 left-0 right-0 h-0.5"
            style={{
              background:
                "linear-gradient(90deg, #ffd700, #ffb300, transparent)",
            }}
          />
        )}
        {!isTopPick && pick.isFeatured && (
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-primary via-primary/60 to-transparent" />
        )}
        <CardContent className="p-5">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2 flex-wrap">
              {isTopPick && (
                <span
                  className="flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded"
                  style={{
                    background: "rgba(255,215,0,0.12)",
                    color: "#ffd700",
                    border: "1px solid rgba(255,215,0,0.25)",
                  }}
                >
                  <Crown className="w-3 h-3" /> {topPickLabels[rank!]}
                </span>
              )}
              <Badge
                className={`text-xs ${getTierBadgeClass(pick.tier)} border-0 rounded-full px-2`}
              >
                {pick.tier === "premium"
                  ? "⭐ Premium"
                  : pick.tier === "monthly"
                    ? "Monthly"
                    : pick.tier === "daily"
                      ? "Daily"
                      : "Free"}
              </Badge>
              <span
                className={`text-xs uppercase font-semibold px-2 py-0.5 rounded-full ${getSportBadgeClass(pick.sportKey)}`}
              >
                {formatSportLabel(pick.sportKey)}
              </span>
              <span className="text-xs text-muted-foreground">
                {PICK_TYPE_LABELS[pick.pickType] ?? pick.pickType}
              </span>
            </div>
            <Badge className={`text-xs ${resultClass} border-0 capitalize`}>
              {pick.result}
            </Badge>
          </div>

          {/* Signal badges + streak badge */}
          {(signals.length > 0 || winStreak >= 3) && (
            <div className="flex gap-1.5 mb-3 flex-wrap">
              {winStreak >= 3 && (
                <span
                  className="text-xs font-bold px-2 py-0.5 rounded"
                  style={{
                    background: "rgba(255,215,0,0.12)",
                    color: "#ffd700",
                    border: "1px solid rgba(255,215,0,0.3)",
                    textShadow: "0 0 8px rgba(255,215,0,0.5)",
                  }}
                >
                  🔥 {winStreak}W STREAK
                </span>
              )}
              {signals.map(s => (
                <span key={s.label} className={s.className}>
                  {s.label}
                </span>
              ))}
            </div>
          )}

          <div className="mb-4">
            <div className="text-xs text-muted-foreground mb-1">
              {pick.awayTeam} @ {pick.homeTeam}
            </div>
            <div className="font-bold text-foreground text-lg leading-tight">
              {pick.recommendation}
            </div>
            {pick.odds && (
              <div className="text-sm text-muted-foreground mt-0.5 font-medium">
                {pick.odds > 0 ? `+${pick.odds}` : pick.odds}
              </div>
            )}
            {pick.bookmakerName && (
              <div className="text-xs mt-1" style={{ color: "#f0b800" }}>
                📚 Best at {pick.bookmakerName}
              </div>
            )}
          </div>

          <ConfidenceBar score={pick.confidenceScore} />

          {pick.edgeScore && (
            <div className="mt-3 flex items-center gap-1.5">
              <Zap className="w-3 h-3 text-primary" />
              <span className="text-xs text-muted-foreground">Edge Score:</span>
              <span className="text-xs font-bold text-primary">
                {pick.edgeScore}/10
              </span>
            </div>
          )}

          {pick.aiAnalysis ? (
            <div className="mt-3 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
              {pick.aiAnalysis}
            </div>
          ) : null}

          {pick.keyFactors &&
            Array.isArray(pick.keyFactors) &&
            pick.keyFactors.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {(pick.keyFactors as string[])
                  .slice(0, 2)
                  .map((f: string, i: number) => (
                    <span
                      key={i}
                      className="text-xs bg-secondary text-muted-foreground px-2 py-0.5 rounded-full"
                    >
                      {f}
                    </span>
                  ))}
              </div>
            )}
          <div
            className="mt-3 flex justify-end"
            onClick={e => e.preventDefault()}
          >
            <SharePickCard pick={pick} />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function GeneratePickDialog({
  open,
  onClose,
  onGenerated,
  sports,
}: {
  open: boolean;
  onClose: () => void;
  onGenerated: () => void;
  sports: { key: string; name: string; icon: string }[];
}) {
  const [matchup, setMatchup] = useState("");
  const [genSport, setGenSport] = useState("nfl");
  const [context, setContext] = useState("");

  const generateAI = trpc.picks.generateAI.useMutation({
    onSuccess: () => {
      toast.success("AI pick generated! Refreshing picks...");
      setMatchup("");
      setContext("");
      onClose();
      onGenerated();
    },
    onError: err => toast.error(err.message || "Generation failed"),
  });

  const handleSubmit = () => {
    if (!matchup.trim()) {
      toast.error("Please enter a matchup (e.g. Chiefs vs Raiders)");
      return;
    }
    generateAI.mutate({
      sportKey: genSport,
      matchup: matchup.trim(),
      context: context.trim() || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-primary" /> Generate AI Pick
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-1">
          <div>
            <Label className="text-xs font-medium text-muted-foreground">
              Sport
            </Label>
            <Select value={genSport} onValueChange={setGenSport}>
              <SelectTrigger className="mt-1 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sports.map(s => (
                  <SelectItem key={s.key} value={s.key}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs font-medium text-muted-foreground">
              Matchup
            </Label>
            <Input
              placeholder="e.g. Chiefs vs Raiders"
              value={matchup}
              onChange={e => setMatchup(e.target.value)}
              className="mt-1 h-8 text-xs"
            />
          </div>
          <div>
            <Label className="text-xs font-medium text-muted-foreground">
              Context (optional)
            </Label>
            <Textarea
              placeholder="Any additional context..."
              value={context}
              onChange={e => setContext(e.target.value)}
              className="mt-1 text-xs min-h-20"
            />
          </div>
          <Button
            onClick={handleSubmit}
            disabled={generateAI.isPending}
            className="w-full h-8 text-xs"
          >
            {generateAI.isPending ? "Generating..." : "Generate Pick"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FilterBar({
  filters,
  setFilters,
  sports,
  activeFilterCount,
  sportCounts,
  newPickSports,
  favorites,
  onToggleFavorite,
}: {
  filters: FilterState;
  setFilters: (f: FilterState) => void;
  sports: { key: string; name: string; icon: string }[] | undefined;
  activeFilterCount: number;
  sportCounts?: Record<string, number>;
  newPickSports?: string[];
  favorites: string[];
  onToggleFavorite: (key: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const updateFilter = <K extends keyof FilterState>(
    key: K,
    value: FilterState[K]
  ) => {
    const next = { ...filters, [key]: value };
    setFilters(next);
    storeFilters(next);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    storeFilters(DEFAULT_FILTERS);
  };

  return (
    <div className="mb-6 space-y-3">
      {/* Sport Tab Buttons — always visible */}
      <TooltipProvider delayDuration={300}>
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { key: "all", name: "All Sports", icon: "🏆" },
            ...(sports ?? []),
          ].map((s: any) => {
            const isActive = filters.sport === s.key;
            const sportClass = s.key === "all" ? "" : getSportBadgeClass(s.key);
            const isFav = favorites.includes(s.key);
            const hasNew =
              s.key !== "all" && (newPickSports ?? []).includes(s.key);
            const legend = SPORT_LEGEND[s.key];
            return (
              <Tooltip key={s.key}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => updateFilter("sport", s.key)}
                    className={`group relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                      isActive
                        ? s.key === "all"
                          ? "bg-primary/20 border-primary text-primary"
                          : `${sportClass} border-current opacity-100`
                        : "bg-transparent border-white/10 text-white/50 hover:border-white/25 hover:text-white/75"
                    }`}
                  >
                    {/* New pick pulse dot */}
                    {hasNew && (
                      <span
                        className="new-pick-dot"
                        title="New pick in last 24h"
                      />
                    )}
                    <span>{s.icon}</span>
                    <span>{s.name}</span>
                    {/* Count badge */}
                    {s.key !== "all" &&
                      sportCounts &&
                      (sportCounts[s.key] ?? 0) > 0 && (
                        <span
                          className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold leading-none"
                          style={{
                            background: isActive
                              ? "rgba(0,0,0,0.25)"
                              : "rgba(255,255,255,0.10)",
                            color: isActive
                              ? "inherit"
                              : "rgba(255,255,255,0.55)",
                          }}
                        >
                          {sportCounts[s.key]}
                        </span>
                      )}
                    {/* Favorite star — only on non-all tabs */}
                    {s.key !== "all" && (
                      <span
                        className={`sport-tab-star ${isFav ? "starred" : ""}`}
                        onClick={e => {
                          e.stopPropagation();
                          onToggleFavorite(s.key);
                        }}
                        title={
                          isFav ? "Remove from favorites" : "Add to favorites"
                        }
                      >
                        <Star
                          className="w-3 h-3"
                          fill={isFav ? "currentColor" : "none"}
                        />
                      </span>
                    )}
                  </button>
                </TooltipTrigger>
                {legend && (
                  <TooltipContent
                    side="bottom"
                    className="rounded-xl px-3 py-2 text-xs"
                    style={{
                      background: "rgba(8,8,18,0.97)",
                      border: `1px solid ${legend.color}25`,
                      color: "rgba(255,255,255,0.85)",
                      backdropFilter: "blur(16px)",
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ background: legend.color }}
                      />
                      <span>{legend.desc}</span>
                      {hasNew && (
                        <span
                          className="ml-1 text-[10px] font-bold"
                          style={{ color: "#22d3ee" }}
                        >
                          ● New
                        </span>
                      )}
                    </div>
                  </TooltipContent>
                )}
              </Tooltip>
            );
          })}
        </div>
      </TooltipProvider>

      <div className="w-full sm:max-w-md">
        <Label
          htmlFor="pick-board-search"
          className="text-xs text-muted-foreground mb-1 block"
        >
          Search teams or recommendations
        </Label>
        <Input
          id="pick-board-search"
          type="search"
          placeholder="Team name, player or recommendation..."
          value={filters.searchQuery}
          maxLength={200}
          onChange={e => updateFilter("searchQuery", e.target.value)}
          className="h-9 text-sm"
        />
      </div>

      {/* Date Preset Row */}
      <div className="flex items-center gap-2 flex-wrap">
        <Calendar className="w-3.5 h-3.5 text-white/40 shrink-0" />
        {DATE_PRESETS.map(preset => {
          const isActive = filters.datePreset === preset.value;
          return (
            <button
              key={preset.value}
              onClick={() => updateFilter("datePreset", preset.value)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-all border ${
                isActive
                  ? "bg-blue-500/20 border-blue-400 text-blue-300"
                  : "bg-transparent border-white/10 text-white/50 hover:border-white/25 hover:text-white/75"
              }`}
            >
              <span>{preset.icon}</span>
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>
      {filters.datePreset === "custom" && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 w-full sm:w-auto">
            <Label
              htmlFor="pick-board-date-from"
              className="text-xs text-muted-foreground mb-1 block"
            >
              From date
            </Label>
            <Input
              id="pick-board-date-from"
              type="date"
              value={filters.customDateFrom}
              max={filters.customDateTo || undefined}
              onChange={e => updateFilter("customDateFrom", e.target.value)}
              aria-describedby="pick-board-date-help"
              aria-invalid={!getPickBoardDateRange(filters)}
              className="h-9 text-sm w-full sm:w-44"
            />
          </div>
          <div className="min-w-0 w-full sm:w-auto">
            <Label
              htmlFor="pick-board-date-to"
              className="text-xs text-muted-foreground mb-1 block"
            >
              To date
            </Label>
            <Input
              id="pick-board-date-to"
              type="date"
              value={filters.customDateTo}
              min={filters.customDateFrom || undefined}
              onChange={e => updateFilter("customDateTo", e.target.value)}
              aria-describedby="pick-board-date-help"
              aria-invalid={!getPickBoardDateRange(filters)}
              className="h-9 text-sm w-full sm:w-44"
            />
          </div>
          <p
            id="pick-board-date-help"
            role="status"
            className="w-full text-xs text-muted-foreground"
          >
            {getPickBoardDateRange(filters)
              ? "Both dates are included. Dates use your local timezone."
              : "Choose both dates, with the end date on or after the start date."}
          </p>
        </div>
      )}

      {/* Secondary controls row — sort, tier, sportsbook, advanced */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Sort dropdown */}
        <Select
          value={filters.sortBy}
          onValueChange={v => updateFilter("sortBy", v as SortOption)}
        >
          <SelectTrigger
            aria-label="Sort picks"
            className="w-full sm:w-52 h-9 text-xs"
            style={{
              background: "rgba(0,255,135,0.04)",
              border: "1px solid rgba(0,255,135,0.15)",
            }}
          >
            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-primary" />
              <SelectValue placeholder="Sort by..." />
            </div>
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map(opt => (
              <SelectItem key={opt.value} value={opt.value}>
                <span className="flex items-center gap-2">
                  <span>{opt.icon}</span>
                  <span>{opt.label}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Sportsbook filter */}
        <Select
          value={filters.sportsbook}
          onValueChange={v => updateFilter("sportsbook", v)}
        >
          <SelectTrigger
            aria-label="Filter by sportsbook"
            className="w-40 h-9 text-xs"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SPORTSBOOKS.map(b => (
              <SelectItem key={b.value} value={b.value}>
                {b.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Tier filter */}
        <Select
          value={filters.tier}
          onValueChange={v => updateFilter("tier", v)}
        >
          <SelectTrigger
            aria-label="Filter by pick tier"
            className="w-36 h-9 text-xs"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Picks</SelectItem>
            <SelectItem value="free">Free Picks</SelectItem>
            <SelectItem value="premium">Premium Picks</SelectItem>
          </SelectContent>
        </Select>

        {/* Advanced filters toggle */}
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-2 relative"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          aria-controls="pick-board-advanced-filters"
          style={
            expanded
              ? {
                  background: "rgba(0,255,135,0.08)",
                  borderColor: "rgba(0,255,135,0.3)",
                }
              : {}
          }
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="text-xs">More</span>
          {activeFilterCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-primary text-[10px] font-bold flex items-center justify-center text-background">
              {activeFilterCount}
            </span>
          )}
          <ChevronDown
            className={`w-3 h-3 transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </Button>

        {/* Reset */}
        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="h-9 gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={resetFilters}
          >
            <X className="w-3 h-3" /> Clear All
          </Button>
        )}
      </div>
      {(filters.sortBy === "game_time_asc" ||
        filters.sortBy === "game_time_desc") && (
        <p className="text-xs text-muted-foreground">
          Game start uses the scheduled time when available, otherwise the pick
          date. Dates use your local timezone.
        </p>
      )}

      {/* Expanded advanced filters */}
      {expanded && (
        <Card
          id="pick-board-advanced-filters"
          className="border-border"
          style={{
            background: "rgba(0,255,135,0.02)",
            borderColor: "rgba(0,255,135,0.1)",
          }}
        >
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Bet Type */}
              <div>
                <Label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                  Bet Type
                </Label>
                <Select
                  value={filters.pickType}
                  onValueChange={v => updateFilter("pickType", v)}
                >
                  <SelectTrigger
                    aria-label="Filter by bet type"
                    className="h-8 text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    {Object.entries(PICK_TYPE_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Settled results live in Backtesting; this board stays focused on actionable bets. */}
              <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3">
                <p className="text-xs font-semibold text-emerald-300">
                  Active bets only
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Settled picks are kept in Backtesting for historical analysis.
                </p>
                <Link
                  href="/backtesting"
                  className="mt-2 inline-flex text-xs font-semibold text-emerald-300 hover:text-emerald-200"
                >
                  Open Backtesting →
                </Link>
              </div>

              {/* Min Confidence */}
              <div>
                <Label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                  Min Confidence:{" "}
                  <span className="text-primary font-bold">
                    {filters.minConfidence}%
                  </span>
                </Label>
                <Slider
                  value={[filters.minConfidence]}
                  onValueChange={([v]) => updateFilter("minConfidence", v)}
                  min={0}
                  max={95}
                  step={5}
                  className="mt-2"
                />
              </div>

              {/* Min Edge */}
              <div>
                <Label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                  Min Edge Score:{" "}
                  <span className="text-primary font-bold">
                    {filters.minEdge}/10
                  </span>
                </Label>
                <Slider
                  value={[filters.minEdge]}
                  onValueChange={([v]) => updateFilter("minEdge", v)}
                  min={0}
                  max={9}
                  step={1}
                  className="mt-2"
                />
              </div>
            </div>

            {/* Quick filter presets */}
            <div className="mt-4 pt-3 border-t border-border">
              <span className="text-xs text-muted-foreground mr-3">
                Quick presets:
              </span>
              <div className="inline-flex gap-2 flex-wrap mt-1">
                <button
                  onClick={() => {
                    const next = {
                      ...filters,
                      minConfidence: 80,
                      minEdge: 5,
                      sortBy: "confidence_desc" as SortOption,
                    };
                    setFilters(next);
                    storeFilters(next);
                  }}
                  className="text-xs px-3 py-1 rounded-full transition-all hover:scale-105"
                  style={{
                    background: "rgba(0,255,135,0.1)",
                    border: "1px solid rgba(0,255,135,0.25)",
                    color: "#00ff87",
                  }}
                >
                  🔥 High Confidence (80%+)
                </button>
                <button
                  onClick={() => {
                    const next = {
                      ...filters,
                      minEdge: 7,
                      sortBy: "edge_desc" as SortOption,
                    };
                    setFilters(next);
                    storeFilters(next);
                  }}
                  className="text-xs px-3 py-1 rounded-full transition-all hover:scale-105"
                  style={{
                    background: "rgba(255,107,53,0.1)",
                    border: "1px solid rgba(255,107,53,0.25)",
                    color: "#ff6b35",
                  }}
                >
                  ⚡ Sharp Plays (Edge 7+)
                </button>
                <button
                  onClick={() => {
                    const next = {
                      ...filters,
                      result: "win",
                      sortBy: "confidence_desc" as SortOption,
                    };
                    setFilters(next);
                    storeFilters(next);
                  }}
                  className="text-xs px-3 py-1 rounded-full transition-all hover:scale-105"
                  style={{
                    background: "rgba(212,160,23,0.1)",
                    border: "1px solid rgba(212,160,23,0.25)",
                    color: "#f0b800",
                  }}
                >
                  ✅ Winners Only
                </button>
                <button
                  onClick={() => {
                    const next = {
                      ...filters,
                      pickType: "player_prop",
                      sortBy: "edge_desc" as SortOption,
                    };
                    setFilters(next);
                    storeFilters(next);
                  }}
                  className="text-xs px-3 py-1 rounded-full transition-all hover:scale-105"
                  style={{
                    background: "rgba(212,160,23,0.1)",
                    border: "1px solid rgba(212,160,23,0.25)",
                    color: "#d4a017",
                  }}
                >
                  🏀 Player Props
                </button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Push notification opt-in button
function PushNotificationButton({ isPremiumUser }: { isPremiumUser: boolean }) {
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const { data: vapidData } = trpc.push.getVapidPublicKey.useQuery();
  const { data: statusData } = trpc.push.getStatus.useQuery(undefined, {
    enabled: isPremiumUser,
  });
  const subscribeMutation = trpc.push.subscribe.useMutation();
  const unsubscribeMutation = trpc.push.unsubscribe.useMutation();

  useEffect(() => {
    if (statusData) setSubscribed(statusData.subscribed);
  }, [statusData]);

  const handleToggle = useCallback(async () => {
    if (!isPremiumUser) {
      toast.error("Push notifications require an active subscription");
      return;
    }
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      toast.error("Push notifications are not supported in this browser");
      return;
    }
    setLoading(true);
    try {
      if (subscribed) {
        // Unsubscribe
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await sub.unsubscribe();
          await unsubscribeMutation.mutateAsync({ endpoint: sub.endpoint });
        }
        setSubscribed(false);
        toast.success("Push notifications disabled");
      } else {
        // Subscribe
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          toast.error("Please allow notifications in your browser settings");
          setLoading(false);
          return;
        }
        const reg = await navigator.serviceWorker.ready;
        const publicKey = vapidData?.publicKey;
        if (!publicKey) {
          toast.error("Push service not configured");
          setLoading(false);
          return;
        }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: publicKey,
        });
        const json = sub.toJSON();
        await subscribeMutation.mutateAsync({
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
          userAgent: navigator.userAgent.slice(0, 200),
        });
        setSubscribed(true);
        toast.success("🔔 You'll be notified when high-confidence picks drop!");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to update notification settings");
    }
    setLoading(false);
  }, [
    subscribed,
    isPremiumUser,
    vapidData,
    subscribeMutation,
    unsubscribeMutation,
  ]);

  if (!isPremiumUser) return null;

  return (
    <Button
      variant="outline"
      size="sm"
      className="h-9 gap-2"
      onClick={handleToggle}
      disabled={loading}
      style={
        subscribed
          ? {
              background: "rgba(0,255,135,0.08)",
              borderColor: "rgba(0,255,135,0.3)",
              color: "#00ff87",
            }
          : {}
      }
      title={
        subscribed
          ? "Disable pick alerts"
          : "Get notified for 85%+ confidence picks"
      }
    >
      {subscribed ? (
        <Bell className="w-3.5 h-3.5" />
      ) : (
        <BellOff className="w-3.5 h-3.5" />
      )}
      <span className="text-xs hidden sm:inline">
        {subscribed ? "Alerts On" : "Get Alerts"}
      </span>
    </Button>
  );
}

export default function Picks() {
  const { user } = useAuth();
  const [filters, setFilters] = useState<FilterState>(getStoredFilters);
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const dateRange = useMemo(
    () => getPickBoardDateRange(filters),
    [filters.datePreset, filters.customDateFrom, filters.customDateTo]
  );
  const {
    data: picksData,
    isLoading,
    isFetching,
    dataUpdatedAt,
    refetch,
  } = trpc.picks.list.useQuery({
    sportKey: filters.sport === "all" ? undefined : filters.sport,
    tier:
      filters.tier === "all"
        ? undefined
        : (filters.tier as "free" | "premium" | "all"),
    dateFrom: dateRange.dateFrom,
    dateTo: dateRange.dateTo,
    limit: 100,
  }, {
    staleTime: 20_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  } = trpc.picks.list.useQuery(
    {
      sportKey: filters.sport === "all" ? undefined : filters.sport,
      tier:
        filters.tier === "all"
          ? undefined
          : (filters.tier as "free" | "premium" | "all"),
      dateFrom: dateRange?.dateFrom,
      dateTo: dateRange?.dateTo,
      limit: 100,
    },
    {
      enabled: dateRange !== null,
      staleTime: 20_000,
      refetchInterval: 60_000,
      refetchOnWindowFocus: true,
    }
  );
  const { data: sports } = trpc.picks.sports.useQuery();
  const { data: sportCounts } = trpc.picks.sportCounts.useQuery(undefined, {
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
  const { data: newPickSports } = trpc.picks.newPickSports.useQuery(undefined, {
    staleTime: 60_000,
    refetchInterval: 120_000,
  });

  // Favorites state (localStorage-backed)
  const [favorites, setFavorites] = useState<string[]>(getStoredFavorites);
  const handleToggleFavorite = (key: string) => {
    setFavorites(prev => {
      const next = prev.includes(key)
        ? prev.filter(k => k !== key)
        : [...prev, key];
      storeFavorites(next);
      return next;
    });
  };

  // Sort sports list: favorites pinned first
  const sortedSports = useMemo(() => {
    if (!sports) return sports;
    return [
      ...sports.filter((s: any) => favorites.includes(s.key)),
      ...sports.filter((s: any) => !favorites.includes(s.key)),
    ];
  }, [sports, favorites]);

  const subscriptionIsCurrent =
    !user?.subscriptionExpiresAt ||
    new Date(String(user.subscriptionExpiresAt)).getTime() > Date.now();
  const isPremiumUser =
    user?.role === "admin" ||
    !!(
      user?.subscriptionTier &&
      user.subscriptionTier !== "free" &&
      subscriptionIsCurrent
    );

  // Count active filters (beyond defaults)
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.sport !== "all") count++;
    if (filters.tier !== "all") count++;
    if (filters.pickType !== "all") count++;
    if (filters.minConfidence > 0) count++;
    if (filters.minEdge > 0) count++;
    if (filters.sortBy !== "confidence_desc") count++;
    if (filters.sportsbook !== "all") count++;
    if (filters.datePreset !== "upcoming") count++;
    if (filters.searchQuery.trim()) count++;
    return count;
  }, [filters]);

  // Client-side filtering and sorting
  const filteredAndSortedPicks = useMemo(() => {
    if (!picksData?.picks) return [];
    let picks = [...picksData.picks];

    // Apply client-side filters
    const query = searchQuery.trim().toLowerCase();
    if (query) {
      picks = picks.filter((p: any) =>
        [
          p.recommendation,
          p.awayTeam,
          p.homeTeam,
          p.sportKey,
          p.bookmakerName,
          PICK_TYPE_LABELS[p.pickType] ?? p.pickType,
        ]
          .filter(Boolean)
          .some(value => String(value).toLowerCase().includes(query))
      );
    }
    if (filters.pickType !== "all")
      picks = picks.filter((p: any) => p.pickType === filters.pickType);
    // The Picks board is an action queue, not a results archive.
    picks = picks.filter((p: any) => p.result === "pending" || !p.result);
    if (filters.minConfidence > 0)
      picks = picks.filter(
        (p: any) => (p.confidenceScore || 0) >= filters.minConfidence
      );
    if (filters.minEdge > 0)
      picks = picks.filter((p: any) => (p.edgeScore || 0) >= filters.minEdge);
    if (filters.sportsbook !== "all")
      picks = picks.filter(
        (p: any) =>
          p.bookmakerName
            ?.toLowerCase()
            .includes(filters.sportsbook.toLowerCase()) ||
          p.aiAnalysis?.toLowerCase().includes(filters.sportsbook.toLowerCase())
      );

    // Sort
    picks.sort((a: any, b: any) => {
      switch (filters.sortBy) {
        case "confidence_desc":
          return (b.confidenceScore || 0) - (a.confidenceScore || 0);
        case "confidence_asc":
          return (a.confidenceScore || 0) - (b.confidenceScore || 0);
        case "edge_desc":
          return (b.edgeScore || 0) - (a.edgeScore || 0);
        case "edge_asc":
          return (a.edgeScore || 0) - (b.edgeScore || 0);
        case "newest":
          return (
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime()
          );
        case "oldest":
          return (
            new Date(a.createdAt || 0).getTime() -
            new Date(b.createdAt || 0).getTime()
          );
        case "odds_best":
          return (b.odds || 0) - (a.odds || 0);
        default:
          return 0;
      }
    });

    return picks;
  }, [picksData?.picks, filters, searchQuery]);
  const filteredAndSortedPicks = useMemo(
    () =>
      dedupePickBoardRows(
        filterAndSortPickBoard(picksData?.picks ?? [], filters)
      ),
    [picksData?.picks, filters]
  );

  // Top 3 picks by combined confidence + edge score (pinned to top when no active filters)
  const topPickIds = useMemo(() => {
    if (!picksData?.picks) return new Set<number>();
    const sorted = [...picksData.picks]
      .filter((p: any) => p.result === "pending" || !p.result)
      .sort((a: any, b: any) => {
        const scoreA = (a.confidenceScore || 0) * 0.7 + (a.edgeScore || 0) * 3;
        const scoreB = (b.confidenceScore || 0) * 0.7 + (b.edgeScore || 0) * 3;
        return scoreB - scoreA;
      })
      .slice(0, 3);
    return new Set(sorted.map((p: any) => p.id));
  }, [picksData?.picks]);

  // Compute per-pick win streak from the full picks list (sorted by date desc)
  const pickStreakMap = useMemo(() => {
    const map = new Map<number, number>();
    if (!picksData?.picks) return map;
    // Sort all settled wins by date descending to find consecutive win runs
    const settled = [...picksData.picks]
      .filter(
        (p: any) =>
          p.result === "win" || p.result === "loss" || p.result === "push"
      )
      .sort(
        (a: any, b: any) =>
          new Date(b.createdAt ?? b.pickDate ?? 0).getTime() -
          new Date(a.createdAt ?? a.pickDate ?? 0).getTime()
      );
    let streak = 0;
    for (const p of settled) {
      if (p.result === "win") {
        streak++;
        map.set(p.id, streak);
      } else {
        streak = 0;
        map.set(p.id, 0);
      }
    }
    return map;
  }, [picksData?.picks]);

  // When no active filters, pin top picks to the front
  const displayPicks = useMemo(() => {
    const hasActiveFilters = activeFilterCount > 0;
    const annotated = filteredAndSortedPicks.map((p: any) => ({
      ...p,
      winStreak: pickStreakMap.get(p.id) ?? 0,
    }));
    if (hasActiveFilters) return annotated;
    const top = annotated.filter((p: any) => topPickIds.has(p.id));
    const rest = annotated.filter((p: any) => !topPickIds.has(p.id));
    return [...top, ...rest];
  }, [filteredAndSortedPicks, topPickIds, activeFilterCount, pickStreakMap]);

  return (
    <div className="min-h-screen mobile-nav-page bg-background">
      <Navbar />
      <div className="h-16" aria-hidden="true" />
      <div className="container pt-4 pb-12">
      <div className="page-top container pt-4 pb-12">
        {/* Push notification prompt */}
        <PushNotificationBanner />
        {/* Live game scores ticker (SharpAPI Game State) */}
        <GameStateWidget variant="ticker" className="mb-4" />
        <LiveOddsTicker className="mb-4 border border-border/30 rounded-lg p-3 bg-card/30" />
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-3xl text-white">
              AI <span className="text-emerald-gradient">Picks</span>
            </h1>
            <p className="text-white/45 text-sm mt-1.5">
              Confidence-scored predictions across all sports
            </p>
          </div>
          <div className="flex items-center gap-3">
            <PushNotificationButton isPremiumUser={isPremiumUser} />
            <Link href="/backtesting">
              <Button variant="outline" size="sm" className="h-9 gap-2">
                <Calendar className="w-3.5 h-3.5" /> Backtesting
              </Button>
            </Link>
            <Button
              onClick={() => refetch()}
              variant="outline"
              size="sm"
              disabled={!dateRange}
              className="h-9 gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
            {user?.role === "admin" && (
              <Button
                onClick={() => setGenerateOpen(true)}
                className="gap-2 bg-primary hover:bg-primary/90 h-9"
              >
                <Brain className="w-4 h-4" /> Generate
              </Button>
            )}
          </div>
        </div>

        {/* Live board overview */}
        <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            {
              label: "Active picks",
              value: isLoading
                ? "…"
                : (picksData?.picks ?? []).filter(
                    (pick: any) => pick.result === "pending" || !pick.result
                  ).length,
              detail: "Upcoming and actionable",
            },
            {
              label: "Sports covered",
              value: isLoading
                ? "…"
                : new Set(
                    (picksData?.picks ?? [])
                      .filter(
                        (pick: any) => pick.result === "pending" || !pick.result
                      )
                      .map((pick: any) => pick.sportKey)
                  ).size,
              detail: "Across this board",
            },
            {
              label: "Average confidence",
              value: (() => {
                const values = (picksData?.picks ?? [])
                  .filter(
                    (pick: any) =>
                      (pick.result === "pending" || !pick.result) &&
                      pick.confidenceScore !== null &&
                      pick.confidenceScore !== undefined &&
                      Number.isFinite(Number(pick.confidenceScore))
                  )
                  .map((pick: any) => Number(pick.confidenceScore));
                return isLoading
                  ? "…"
                  : values.length
                    ? `${Math.round(values.reduce((sum: number, value: number) => sum + value, 0) / values.length)}%`
                    : "—";
              })(),
              detail: "Model score, not win probability",
            },
            {
              label: "Average edge score",
              value: (() => {
                const values = (picksData?.picks ?? [])
                  .filter(
                    (pick: any) =>
                      (pick.result === "pending" || !pick.result) &&
                      pick.edgeScore !== null &&
                      pick.edgeScore !== undefined &&
                      Number.isFinite(Number(pick.edgeScore))
                  )
                  .map((pick: any) => Number(pick.edgeScore));
                return isLoading
                  ? "…"
                  : values.length
                    ? `${(values.reduce((sum: number, value: number) => sum + value, 0) / values.length).toFixed(1)}/10`
                    : "—";
              })(),
              detail: "Only picks with an edge score",
            },
          ].map(metric => (
            <Card key={metric.label} className="border-border/70 bg-card/70">
              <CardContent className="p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {metric.label}
                </div>
                <div className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {metric.value}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {metric.detail}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="mb-4 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {isFetching ? "Updating live board…" : "Live board"} · Updated{" "}
            {dataUpdatedAt
              ? new Date(dataUpdatedAt).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })
              : "when data loads"}
          </span>
          <span>Settled picks are preserved in Backtesting</span>
        </div>

        {/* My Sports Quick Filter */}
        {favorites.length > 0 && (
          <div className="mb-4 flex items-center gap-2">
            <button
              onClick={() => {
                const nextSport =
                filters.sport !== "all" && favorites.includes(filters.sport)
                  ? "all"
                  : (favorites[0] ?? "all");
              const next = { ...filters, sport: nextSport };
              setFilters(next);
              storeFilters(next);
                const next = {
                  ...filters,
                  sport: favorites.includes(filters.sport)
                    ? "all"
                    : (favorites[0] ?? "all"),
                };
                setFilters(next);
                storeFilters(next);
              }}
              className="px-4 py-2 rounded-xl bg-lime-400/10 border border-lime-400/30 hover:bg-lime-400/15 transition-all text-sm font-medium text-lime-400"
            >
              ⭐ My Sports{" "}
              {filters.sport && favorites.includes(filters.sport) ? "✓" : ""}
            </button>
            <span className="text-xs text-white/40">
              {favorites.length} favorited
            </span>
          </div>
        )}

        <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            {
              label: "Active picks",
              value: picksData?.picks?.filter((pick: any) => pick.result === "pending" || !pick.result).length ?? "—",
              detail: "Upcoming and actionable",
            },
            {
              label: "Sports covered",
              value: isLoading ? "…" : new Set((picksData?.picks ?? []).filter((pick: any) => pick.result === "pending" || !pick.result).map((pick: any) => pick.sportKey)).size,
              detail: "In the current board",
            },
            {
              label: "Average confidence",
              value: (() => {
                const values = (picksData?.picks ?? []).filter((pick: any) => (pick.result === "pending" || !pick.result) && pick.confidenceScore !== null && pick.confidenceScore !== undefined && Number.isFinite(Number(pick.confidenceScore))).map((pick: any) => Number(pick.confidenceScore));
                return values.length ? `${Math.round(values.reduce((sum: number, value: number) => sum + value, 0) / values.length)}%` : "—";
              })(),
              detail: "Model scores, not win probability",
            },
            {
              label: "Average edge score",
              value: (() => {
                const values = (picksData?.picks ?? []).filter((pick: any) => (pick.result === "pending" || !pick.result) && pick.edgeScore !== null && pick.edgeScore !== undefined && Number.isFinite(Number(pick.edgeScore))).map((pick: any) => Number(pick.edgeScore));
                return values.length ? `${(values.reduce((sum: number, value: number) => sum + value, 0) / values.length).toFixed(1)}/10` : "—";
              })(),
              detail: "Only where an edge score is supplied",
            },
          ].map(metric => (
            <Card key={metric.label} className="border-border/70 bg-card/70">
              <CardContent className="p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{metric.label}</div>
                <div className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">{metric.value}</div>
                <div className="mt-1 text-xs text-muted-foreground">{metric.detail}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Search the active board */}
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={event => setSearchQuery(event.target.value)}
              placeholder="Search teams, matchups, picks, sports or books…"
              aria-label="Search active picks"
              className="h-11 rounded-xl border-border/70 bg-card/70 pl-10 text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="text-xs text-muted-foreground">
            Live board refreshes every minute · Settled picks are preserved in Backtesting
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="text-sm text-white/55">
            Filter the board, then organize selections into private plans.
          </p>
          <Button
            variant={organizerOpen ? "default" : "outline"}
            aria-expanded={organizerOpen}
            aria-controls="my-organizer"
            onClick={() => setOrganizerOpen(open => !open)}
          >
            {organizerOpen
              ? "Hide My Picks & Plans"
              : "My Picks, Parlays & Trade Plans"}
          </Button>
        </div>
        {organizerOpen && (
          <div className="mb-6">
            <Suspense
              fallback={
                <div
                  className="h-48 rounded-2xl border border-white/10 p-6 text-white/50"
                  role="status"
                >
                  Loading your organizer…
                </div>
              }
            >
              <PickOrganizer picks={filteredAndSortedPicks} />
            </Suspense>
          </div>
        )}
        {/* Filter & Sort Bar */}
        <FilterBar
          filters={filters}
          setFilters={setFilters}
          sports={sortedSports}
          activeFilterCount={activeFilterCount}
          sportCounts={sportCounts}
          newPickSports={newPickSports ?? []}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
        />

        {/* Results count */}
        {!isLoading && picksData?.picks && (
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <p className="text-xs text-muted-foreground">
              Showing{" "}
              <span className="text-primary font-bold">
                {displayPicks.length}
              </span>{" "}
              of {picksData.picks.length} picks
              {activeFilterCount > 0 && (
                <span className="ml-2 text-primary/70">
                  ({activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""}{" "}
                  active)
                </span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              Sorted by:{" "}
              <span className="text-foreground font-medium">
                {SORT_OPTIONS.find(o => o.value === filters.sortBy)?.label}
              </span>
            </p>
          </div>
        )}

        {/* Top Picks label */}
        {!isLoading && activeFilterCount === 0 && topPickIds.size > 0 && (
          <div className="flex items-center gap-2 mb-3">
            <Crown className="w-4 h-4" style={{ color: "#ffd700" }} />
            <span className="text-xs font-bold" style={{ color: "#ffd700" }}>
              Top Upcoming Picks
            </span>
            <div
              className="flex-1 h-px"
              style={{
                background:
                  "linear-gradient(90deg, rgba(255,215,0,0.3), transparent)",
              }}
            />
          </div>
        )}

        {/* Picks grid */}
        {isLoading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin">
              <Sparkles className="w-6 h-6 text-primary" />
            </div>
            <p className="text-muted-foreground mt-2 text-sm">
              Loading picks...
            </p>
          </div>
        ) : displayPicks.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayPicks.map((pick: any, idx: number) => {
              const rank =
                activeFilterCount === 0 && topPickIds.has(pick.id)
                  ? idx
                  : undefined;
              return (
                <PickCard
                  key={pick.id}
                  pick={pick}
                  isPremiumUser={isPremiumUser}
                  rank={rank}
                />
              );
            })}
          </div>
        ) : (
          <Card className="bg-card border-border p-8 text-center">
            <Filter className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-muted-foreground text-sm mb-3">
              {!dateRange
                ? "Choose a valid custom date range to show picks."
                : picksData?.message ||
                  "No active picks match your current filters."}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFilters(DEFAULT_FILTERS);
                storeFilters(DEFAULT_FILTERS);
              }}
            >
              Reset Filters
            </Button>
          </Card>
        )}
      </div>

      <GeneratePickDialog
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        onGenerated={() => refetch()}
        sports={sports || []}
      />
    </div>
  );
}
