import { useState, useMemo } from "react";
import { getSportBadgeClass } from "@/lib/badges";
import { useAuth } from "@/_core/hooks/useAuth";
import Navbar from "@/components/Navbar";
import { trpc } from "@/lib/trpc";
import { Paywall } from "@/components/Paywall";
import {
  RefreshCw,
  TrendingUp,
  Zap,
  Filter,
  Lock,
  ArrowRight,
  Info,
} from "lucide-react";
import { Link } from "wouter";
import { PremiumCard, EdgeBadge } from "@/components/ui/PremiumCard";

const SPORTS = [
  { key: "all", label: "ALL SPORTS" },
  { key: "americanfootball_nfl", label: "NFL" },
  { key: "basketball_nba", label: "NBA" },
  { key: "baseball_mlb", label: "MLB" },
  { key: "icehockey_nhl", label: "NHL" },
  { key: "soccer_epl", label: "EPL" },
];

const MIN_EV = [
  { value: 0, label: "All +EV" },
  { value: 2, label: "+2% min" },
  { value: 5, label: "+5% min" },
  { value: 10, label: "+10% min" },
];

function americanToDecimal(american: number): number {
  if (american > 0) return american / 100 + 1;
  return 100 / Math.abs(american) + 1;
}

function calcEV(trueProb: number, decimalOdds: number): number {
  return (trueProb * (decimalOdds - 1) - (1 - trueProb)) * 100;
}

function impliedProb(american: number): number {
  if (american > 0) return 100 / (american + 100);
  return Math.abs(american) / (Math.abs(american) + 100);
}

function formatOdds(american: number): string {
  return american > 0 ? `+${american}` : `${american}`;
}

const NeonCard = ({
  children,
  className = "",
  style = {},
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) => <PremiumCard className={`${className}`}>{children}</PremiumCard>;

export default function EVFinder() {
  const { isAuthenticated } = useAuth();
  const { data: subscription } = trpc.subscription.mySubscription.useQuery();
  const [sport, setSport] = useState("all");
  const [minEV, setMinEV] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const hasProAccess =
    subscription?.isActive &&
    (subscription?.tier === "monthly" || subscription?.tier === "yearly");

  // Map sport filter key to SharpAPI league slug
  const sportLeague =
    sport === "all"
      ? undefined
      : sport === "americanfootball_nfl"
        ? "nfl"
        : sport === "basketball_nba"
          ? "nba"
          : sport === "baseball_mlb"
            ? "mlb"
            : sport === "icehockey_nhl"
              ? "nhl"
              : sport === "soccer_epl"
                ? "soccer"
                : undefined;

  const { data, isLoading, refetch } =
    trpc.sharpOpportunities.getEVOpportunities.useQuery(
      { sport: sportLeague, limit: 100, minEV: minEV > 0 ? minEV : undefined },
      { refetchInterval: 30000, enabled: hasProAccess }
    );
  const opportunities = useMemo(() => data?.opportunities ?? [], [data]);

  if (!hasProAccess) {
    return (
      <Paywall
        tier="monthly"
        title="+EV Finder"
        description="Find positive expected value opportunities across all sportsbooks"
      />
    );
  }

  const handleRefresh = () => {
    setRefreshKey(k => k + 1);
    refetch();
  };

  return (
    <div className="min-h-screen mobile-nav-page bg-background text-foreground">
      <Navbar />
      <div className="page-top container pb-16">
        {/* Header */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 mb-4 text-xs font-bold tracking-widest rounded-full bg-[rgba(57,255,20,0.06)] border border-[rgba(57,255,20,0.2)] text-[#39ff14]">
            <span className="live-dot" /> LIVE ODDS SCANNING
          </div>
          <h1 className="font-display text-4xl md:text-5xl text-foreground">
            <span className="text-emerald-gradient">+EV</span> Finder
          </h1>
          <p className="text-muted-foreground mt-2 text-lg max-w-2xl">
            Positive expected value bets identified by comparing true
            probability against sportsbook odds. Only bet when the math is in
            your favor.
          </p>
        </div>

        {/* Info banner */}
        <NeonCard
          className="p-4 mb-6 flex items-start gap-3"
          style={{ borderColor: "rgba(212,160,23,0.2)" }}
        >
          <Info
            className="w-4 h-4 mt-0.5 flex-shrink-0"
            style={{ color: "#f0b800" }}
          />
          <p className="text-sm" style={{ color: "rgba(180,180,210,0.75)" }}>
            <strong style={{ color: "#f0b800" }}>How it works:</strong> We
            calculate the "true" probability of each outcome using a no-vig
            model across multiple sportsbooks. When a book's odds imply a lower
            probability than the true probability, that's a +EV opportunity.
            Positive EV means you profit long-term if you bet it consistently.
          </p>
        </NeonCard>

        {/* Filters */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex flex-wrap items-center gap-1">
            {SPORTS.map(s => (
              <button
                key={s.key}
                onClick={() => setSport(s.key)}
                className="px-3 py-1.5 text-xs font-bold tracking-wider transition-all"
                style={{
                  background:
                    sport === s.key ? "#39ff14" : "rgba(57,255,20,0.06)",
                  color: sport === s.key ? "#080814" : "rgba(57,255,20,0.8)",
                  border: `1px solid ${sport === s.key ? "#39ff14" : "rgba(57,255,20,0.2)"}`,
                  borderRadius: "4px",
                  cursor: "pointer",
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1 sm:ml-auto">
            {MIN_EV.map(m => (
              <button
                key={m.value}
                onClick={() => setMinEV(m.value)}
                className={`px-3 py-1.5 text-xs font-bold tracking-wider transition-all rounded-lg ${
                  minEV === m.value
                    ? "bg-[rgba(212,160,23,0.12)] text-[var(--gold-bright)] border border-[rgba(212,160,23,0.35)]"
                    : "bg-transparent text-muted-foreground border border-border hover:border-[rgba(212,160,23,0.2)]"
                }`}
              >
                {m.label}
              </button>
            ))}
            <button
              onClick={handleRefresh}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-wider ml-2 transition-all rounded-lg bg-[rgba(212,160,23,0.08)] text-[var(--gold)] border border-[rgba(212,160,23,0.25)] hover:bg-[rgba(212,160,23,0.15)]"
            >
              <RefreshCw
                className={`w-3 h-3 ${isLoading ? "animate-spin" : ""}`}
              />
              REFRESH
            </button>
          </div>
        </div>

        {/* Summary stats */}
        {data && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            {[
              {
                label: "Opportunities Found",
                value: opportunities.length.toString(),
                color: "#39ff14",
              },
              {
                label: "Avg EV",
                value:
                  opportunities.length > 0
                    ? `+${(opportunities.reduce((s, o) => s + o.evPercentage, 0) / opportunities.length).toFixed(1)}%`
                    : "—",
                color: "#f0b800",
              },
              {
                label: "Best EV",
                value:
                  opportunities.length > 0
                    ? `+${Math.max(...opportunities.map(o => o.evPercentage)).toFixed(1)}%`
                    : "—",
                color: "#d4a017",
              },
              {
                label: "Last Updated",
                value: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                color: "#39ff14",
              },
            ].map(s => (
              <NeonCard key={s.label} className="p-4 text-center">
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: "1.6rem",
                    color: s.color,
                    textShadow: `0 0 8px ${s.color}50`,
                  }}
                >
                  {s.value}
                </div>
                <div
                  className="text-xs mt-0.5"
                  style={{ color: "rgba(140,140,170,0.7)" }}
                >
                  {s.label}
                </div>
              </NeonCard>
            ))}
          </div>
        )}

        {/* Opportunities table */}
        {isLoading ? (
          <NeonCard className="p-8 text-center">
            <RefreshCw
              className="w-8 h-8 mx-auto mb-3 animate-spin"
              style={{ color: "#39ff14" }}
            />
            <p style={{ color: "rgba(180,180,210,0.6)" }}>
              Scanning odds from tracked sportsbooks...
            </p>
          </NeonCard>
        ) : opportunities.length === 0 ? (
          <NeonCard className="p-12 text-center">
            <TrendingUp
              className="w-10 h-10 mx-auto mb-4"
              style={{ color: "rgba(57,255,20,0.3)" }}
            />
            <p
              className="font-bold mb-2"
              style={{ color: "white", fontSize: "1.2rem" }}
            >
              NO +EV OPPORTUNITIES RIGHT NOW
            </p>
            <p className="text-sm" style={{ color: "rgba(140,140,170,0.6)" }}>
              Markets are efficient at the moment. Check back in a few minutes
              or lower the minimum EV threshold.
            </p>
          </NeonCard>
        ) : (
          <div className="space-y-3">
            {opportunities.map((opp, i) => (
              <NeonCard
                key={opp.id || i}
                className="p-5"
                style={{
                  borderColor:
                    opp.evPercentage >= 10
                      ? "rgba(57,255,20,0.3)"
                      : opp.evPercentage >= 5
                        ? "rgba(212,160,23,0.2)"
                        : "rgba(57,255,20,0.12)",
                }}
              >
                <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                  {/* Game info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold tracking-widest rounded-full ${getSportBadgeClass(opp.league)}`}
                      >
                        {(opp.leagueLabel || opp.league || "").toUpperCase()}
                      </span>
                      {opp.isLive && (
                        <span className="px-2 py-0.5 text-[10px] font-bold tracking-widest rounded-full bg-red-500/20 text-red-400 border border-red-500/30">
                          LIVE
                        </span>
                      )}
                      {opp.isPlayerProp && (
                        <span
                          className="text-xs"
                          style={{ color: "rgba(140,140,170,0.6)" }}
                        >
                          PROP
                        </span>
                      )}
                    </div>
                    <div
                      className="font-bold"
                      style={{ fontSize: "1.1rem", color: "white" }}
                    >
                      {opp.eventName}
                    </div>
                    <div
                      className="text-sm mt-0.5"
                      style={{ color: "rgba(180,180,210,0.7)" }}
                    >
                      <strong style={{ color: "#39ff14" }}>
                        {opp.selection}
                      </strong>
                      {opp.line !== null && (
                        <span className="ml-1 text-xs opacity-60">
                          ({opp.line > 0 ? `+${opp.line}` : opp.line})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Odds comparison */}
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="text-center">
                      <div
                        className="text-xs mb-0.5"
                        style={{ color: "rgba(140,140,170,0.6)" }}
                      >
                        BOOK ODDS
                      </div>
                      <div
                        className="data-table"
                        style={{
                          fontWeight: 700,
                          fontSize: "1.3rem",
                          color: "white",
                        }}
                      >
                        {formatOdds(opp.oddsAmerican)}
                      </div>
                      <div
                        className="text-xs"
                        style={{ color: "rgba(140,140,170,0.5)" }}
                      >
                        {opp.sportsbook}
                      </div>
                    </div>
                    <div className="text-center">
                      <div
                        className="text-xs mb-0.5"
                        style={{ color: "rgba(140,140,170,0.6)" }}
                      >
                        FAIR PROB
                      </div>
                      <div
                        className="data-table"
                        style={{
                          fontWeight: 700,
                          fontSize: "1.3rem",
                          color: "#f0b800",
                        }}
                      >
                        {(opp.fairProbability * 100).toFixed(1)}%
                      </div>
                      <div
                        className="text-xs"
                        style={{ color: "rgba(140,140,170,0.5)" }}
                      >
                        Power devig
                      </div>
                    </div>
                    <div className="text-center">
                      <div
                        className="text-xs mb-0.5"
                        style={{ color: "rgba(140,140,170,0.6)" }}
                      >
                        KELLY %
                      </div>
                      <div
                        className="data-table"
                        style={{
                          fontWeight: 700,
                          fontSize: "1.3rem",
                          color: "var(--accent-cyan)",
                        }}
                      >
                        {opp.kellyPercent.toFixed(1)}%
                      </div>
                    </div>
                    {/* EV badge */}
                    <div
                      className="px-4 py-2 text-center"
                      style={{
                        background:
                          opp.evPercentage >= 10
                            ? "rgba(245,158,11,0.15)"
                            : opp.evPercentage >= 5
                              ? "rgba(34,197,94,0.12)"
                              : "rgba(239,68,68,0.08)",
                        border: `1px solid ${opp.evPercentage >= 10 ? "rgba(245,158,11,0.4)" : opp.evPercentage >= 5 ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.2)"}`,
                        borderRadius: "8px",
                        minWidth: "80px",
                      }}
                    >
                      <div
                        className="data-table"
                        style={{
                          fontWeight: 700,
                          fontSize: "1.5rem",
                          color:
                            opp.evPercentage >= 10
                              ? "var(--cp-gold)"
                              : opp.evPercentage >= 5
                                ? "var(--cp-green)"
                                : "var(--cp-red-light)",
                        }}
                      >
                        +{opp.evPercentage.toFixed(1)}%
                      </div>
                      <div
                        className="text-[10px] font-bold tracking-wider"
                        style={{ color: "rgba(140,140,170,0.6)" }}
                      >
                        EV
                      </div>
                    </div>
                  </div>
                </div>
              </NeonCard>
            ))}
          </div>
        )}

        {/* Premium upsell if not authenticated */}
        {!isAuthenticated && (
          <NeonCard
            className="mt-8 p-8 text-center"
            style={{
              borderColor: "rgba(57,255,20,0.25)",
              background: "rgba(57,255,20,0.03)",
            }}
          >
            <Lock
              className="w-8 h-8 mx-auto mb-3"
              style={{ color: "#39ff14" }}
            />
            <h3
              style={{
                fontWeight: 700,
                fontSize: "1.4rem",
                color: "white",
                textTransform: "uppercase",
              }}
            >
              UNLOCK FULL +EV SCANNER
            </h3>
            <p
              className="text-sm mt-2 mb-5"
              style={{ color: "rgba(180,180,210,0.65)" }}
            >
              Premium members get real-time alerts when +EV opportunities
              appear, historical EV tracking, and Kelly criterion sizing for
              each bet.
            </p>
            <button
              onClick={() => (window.location.href = "/login")}
              className="btn-premium mx-auto"
            >
              GET PREMIUM ACCESS <ArrowRight className="w-4 h-4" />
            </button>
          </NeonCard>
        )}
      </div>
    </div>
  );
}
