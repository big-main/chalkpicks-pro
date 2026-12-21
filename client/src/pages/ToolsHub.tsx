import { Link } from "wouter";
import { useMemo, useState } from "react";
import Navbar from "@/components/Navbar";
import { motion } from "framer-motion";
import {
  Calculator,
  DollarSign,
  Shield,
  Layers,
  Target,
  TrendingUp,
  Sigma,
  Zap,
  Gift,
  Crosshair,
  ArrowRight,
  Search,
  Sparkles,
  Activity,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const tools = [
  {
    href: "/ev-finder",
    label: "+EV Finder",
    icon: TrendingUp,
    desc: "Compare market prices and fair probabilities to identify positive expected value.",
    color: "#39ff14",
  },
  {
    href: "/arbitrage",
    label: "Arbitrage Finder",
    icon: Crosshair,
    desc: "Compare opposing prices and account for fees, limits, and settlement risk.",
    color: "#06b6d4",
  },
  {
    href: "/kalshi",
    label: "Prediction Markets",
    icon: Layers,
    desc: "Explore event contracts, implied probabilities, spreads, and market movement.",
    color: "#a855f7",
  },
  {
    href: "/clv-tracker",
    label: "CLV Tracker",
    icon: TrendingUp,
    desc: "Measure whether your entry prices beat the closing market price.",
    color: "#60a5fa",
  },
  {
    href: "/stats",
    label: "Live Sports Stats",
    icon: Activity,
    desc: "Review live game states, player feed results, and injury updates by sport.",
    color: "#22d3ee",
  },
  {
    href: "/performance",
    label: "Performance Analytics",
    icon: BarChart3,
    desc: "Explore the verified pick record, sport and pick-type results, and monthly performance.",
    color: "#34d399",
  },
  {
    href: "/results",
    label: "Verified Results",
    icon: Shield,
    desc: "Review settled picks and inspect the recorded result history.",
    color: "#60a5fa",
  },
  {
    href: "/line-movement",
    label: "Line Movement",
    icon: Zap,
    desc: "Track price changes and identify meaningful market movement.",
    color: "#f97316",
  },
  {
    href: "/sharp-money",
    label: "Sharp Money",
    icon: Target,
    desc: "Review market signals and price movement associated with respected action.",
    color: "#ec4899",
  },
  {
    href: "/prop-builder",
    label: "Player Props",
    icon: Crosshair,
    desc: "Explore player prop markets, projections, and available pricing.",
    color: "#22d3ee",
  },
  {
    href: "/correlation-finder",
    label: "Correlation Finder",
    icon: Layers,
    desc: "Review relationships between outcomes before building multi-leg bets.",
    color: "#14b8a6",
  },
  {
    href: "/parlay-builder",
    label: "Parlay Builder",
    icon: Layers,
    desc: "Build parlays and evaluate combined prices and probability assumptions.",
    color: "#facc15",
  },
  {
    href: "/monte-carlo",
    label: "Monte Carlo Simulator",
    icon: Sigma,
    desc: "Stress-test bankroll paths, variance, and drawdown scenarios.",
    color: "#a78bfa",
  },
  {
    href: "/strategy-builder",
    label: "Strategy Builder",
    icon: Target,
    desc: "Define betting rules and evaluate them against historical outcomes.",
    color: "#fb923c",
  },
  {
    href: "/backtesting",
    label: "Backtesting",
    icon: TrendingUp,
    desc: "Test strategies against settled ChalkPicks records and review historical results.",
    color: "#34d399",
  },
  {
    href: "/odds-comparison",
    label: "Odds Comparison",
    icon: Calculator,
    desc: "Compare available prices across supported sportsbooks.",
    color: "#38bdf8",
  },
  {
    href: "/consensus",
    label: "Market Consensus",
    icon: Shield,
    desc: "Compare market consensus with ChalkPicks model opinions.",
    color: "#f472b6",
  },
  {
    href: "/elo-ratings",
    label: "Elo Ratings",
    icon: Sigma,
    desc: "Explore team strength ratings and model-implied win probabilities.",
    color: "#84cc16",
  },
  {
    href: "/dfs-optimizer",
    label: "DFS Optimizer",
    icon: Zap,
    desc: "Evaluate daily fantasy roster combinations and projections.",
    color: "#f59e0b",
  },
  {
    href: "/bankroll-tracker",
    label: "Bankroll Tracker",
    icon: DollarSign,
    desc: "Track deposits, stakes, returns, and bankroll performance.",
    color: "#10b981",
  },
  {
    href: "/tools/odds-calculator",
    label: "Odds Calculator",
    icon: Calculator,
    desc: "Convert American, decimal, and fractional odds instantly. Calculate implied probability and payout.",
    color: "#39ff14",
  },
  {
    href: "/tools/roi-calculator",
    label: "ROI Calculator",
    icon: DollarSign,
    desc: "Calculate return on investment, profit/loss, and long-term performance across your betting history.",
    color: "#f0b800",
  },
  {
    href: "/tools/bankroll-manager",
    label: "Bankroll Manager",
    icon: Shield,
    desc: "Set unit sizes, track deposits and withdrawals, and visualize bankroll growth over time.",
    color: "#60a5fa",
  },
  {
    href: "/tools/parlay-calculator",
    label: "Parlay Calculator",
    icon: Layers,
    desc: "Add multiple legs and instantly calculate combined odds, true probability, and potential payout.",
    color: "#06b6d4",
  },
  {
    href: "/tools/kelly-calculator",
    label: "Kelly Calculator",
    icon: Target,
    desc: "Calculate optimal bet sizing using the Kelly Criterion to maximize bankroll growth.",
    color: "#a855f7",
  },
  {
    href: "/tools/ev-calculator",
    label: "EV Calculator",
    icon: TrendingUp,
    desc: "Calculate expected value on any bet by comparing market odds to true probabilities.",
    color: "#ec4899",
  },
  {
    href: "/tools/devig-calculator",
    label: "Devig Calculator",
    icon: Sigma,
    desc: "Remove the sportsbook's vig from any line to find the true no-vig probability and fair odds.",
    color: "#14b8a6",
  },
  {
    href: "/bet-calculator",
    label: "Bet Calculator",
    icon: Zap,
    desc: "All-in-one calculator for odds conversion, Kelly Criterion, and bet sizing.",
    color: "#f97316",
  },
  {
    href: "/tools/free-bet-converter",
    label: "Free Bet Converter",
    icon: Gift,
    desc: "Estimate the hedge stake and modeled net result for a stake-not-returned free bet. Check offer terms and settlement rules.",
    color: "#22d3ee",
  },
  {
    href: "/tools/middles-finder",
    label: "Middles Finder",
    icon: Crosshair,
    desc: "Find middle opportunities where you can win both sides of a bet. Calculate middle window and EV.",
    color: "#fb923c",
  },
];

const categories = [
  { id: "all", label: "All tools" },
  { id: "markets", label: "Markets & edge" },
  { id: "props", label: "Props & parlays" },
  { id: "modeling", label: "Modeling & research" },
  { id: "analytics", label: "Performance & analytics" },
  { id: "bankroll", label: "Bankroll & calculators" },
] as const;

type ToolCategory = (typeof categories)[number]["id"];

function getToolCategory(href: string): Exclude<ToolCategory, "all"> {
  if (
    [
      "/ev-finder",
      "/arbitrage",
      "/kalshi",
      "/line-movement",
      "/sharp-money",
      "/odds-comparison",
      "/consensus",
    ].includes(href)
  )
    return "markets";
  if (
    [
      "/prop-builder",
      "/correlation-finder",
      "/parlay-builder",
      "/tools/parlay-calculator",
      "/tools/free-bet-converter",
      "/tools/middles-finder",
    ].includes(href)
  )
    return "props";
  if (
    [
      "/monte-carlo",
      "/strategy-builder",
      "/elo-ratings",
      "/dfs-optimizer",
    ].includes(href)
  )
    return "modeling";
  if (
    [
      "/stats",
      "/performance",
      "/results",
      "/clv-tracker",
      "/backtesting",
    ].includes(href)
  )
    return "analytics";
  return "bankroll";
}

export default function ToolsHub() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<ToolCategory>("all");
  const visibleTools = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tools.filter(tool => {
      const matchesCategory =
        activeCategory === "all" ||
        getToolCategory(tool.href) === activeCategory;
      const matchesSearch =
        !query ||
        `${tool.label} ${tool.desc} ${getToolCategory(tool.href)}`
          .toLowerCase()
          .includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [search, activeCategory]);

  return (
    <div className="min-h-screen bg-background text-foreground pb-16">
      <Navbar />

      {/* Hero Section */}
      <section className="pt-32 pb-16 px-4 relative overflow-hidden">
        {/* Background gradient */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 800px 600px at 50% 30%, rgba(57, 255, 20, 0.08) 0%, rgba(57, 255, 20, 0.02) 40%, transparent 100%)",
          }}
        />

        <div className="max-w-6xl mx-auto relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-16"
          >
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-4">
              Sports Betting <span className="text-[#39ff14]">Power Tools</span>
            </h1>
            <p className="text-lg text-white/60 max-w-2xl mx-auto">
              Find the right calculator fast. Compare odds, measure expected
              value, size bets, and manage risk.
            </p>
            <div className="max-w-xl mx-auto mt-8 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <input
                type="search"
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search calculators and tools..."
                aria-label="Search tools"
                className="w-full rounded-xl border border-white/10 bg-black/40 py-3 pl-11 pr-4 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-[#39ff14]/50 focus:ring-2 focus:ring-[#39ff14]/10"
              />
            </div>
            <div
              className="mt-5 flex flex-wrap items-center justify-center gap-2"
              role="group"
              aria-label="Filter tools by category"
            >
              {categories.map(item => {
                const active = activeCategory === item.id;
                const count =
                  item.id === "all"
                    ? tools.length
                    : tools.filter(
                        tool => getToolCategory(tool.href) === item.id
                      ).length;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveCategory(item.id)}
                    className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition-all ${
                      active
                        ? "border-[#39ff14]/50 bg-[#39ff14]/10 text-[#39ff14] shadow-[0_0_18px_rgba(57,255,20,0.08)]"
                        : "border-white/10 bg-white/[0.03] text-white/55 hover:border-white/25 hover:text-white/85"
                    }`}
                  >
                    {item.label}
                    <span className="ml-2 text-[10px] opacity-60">{count}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-white/40">
              <Sparkles className="w-3.5 h-3.5 text-[#39ff14]" />
              Showing {visibleTools.length} of {tools.length} tools · Filter by
              workflow or search by outcome
            </div>
          </motion.div>

          {/* Tools Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleTools.map((tool, idx) => {
              const Icon = tool.icon;
              return (
                <motion.div
                  key={tool.href}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: idx * 0.05 }}
                >
                  <Link href={tool.href}>
                    <a className="group relative h-full block">
                      <div
                        className="relative h-full p-5 rounded-xl border border-white/10 bg-gradient-to-br from-white/5 to-transparent hover:from-white/8 transition-all duration-300 cursor-pointer overflow-hidden"
                        style={{
                          borderColor: `${tool.color}20`,
                          background: `linear-gradient(135deg, ${tool.color}05 0%, transparent 100%)`,
                        }}
                      >
                        {/* Glow on hover */}
                        <div
                          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                          style={{
                            background: `radial-gradient(circle at center, ${tool.color}10 0%, transparent 70%)`,
                          }}
                        />

                        {/* Content */}
                        <div className="relative z-10">
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center mb-3"
                            style={{
                              background: `${tool.color}15`,
                              color: tool.color,
                            }}
                          >
                            <Icon className="w-5 h-5" />
                          </div>

                          <h3 className="font-bold text-white mb-2 text-sm">
                            {tool.label}
                          </h3>
                          <p className="text-xs text-white/50 line-clamp-3 mb-4">
                            {tool.desc}
                          </p>

                          <div
                            className="flex items-center gap-1 text-xs font-semibold"
                            style={{ color: tool.color }}
                          >
                            Open Tool
                            <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                          </div>
                        </div>
                      </div>
                    </a>
                  </Link>
                </motion.div>
              );
            })}
          </div>
          {visibleTools.length === 0 && (
            <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.03] p-10 text-center">
              <Search className="mx-auto mb-3 h-7 w-7 text-white/30" />
              <p className="font-semibold text-white">No matching tools</p>
              <p className="mt-1 text-sm text-white/45">
                Try another search term or clear your search.
              </p>
              <button
                onClick={() => {
                  setSearch("");
                  setActiveCategory("all");
                }}
                className="mt-4 rounded-lg border border-[#39ff14]/30 px-4 py-2 text-sm text-[#39ff14] hover:bg-[#39ff14]/10"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-4 bg-gradient-to-b from-transparent via-[rgba(57,255,20,0.02)] to-transparent relative">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Built for Professional Bettors
            </h2>
            <p className="text-white/60 max-w-2xl mx-auto">
              Use the calculators for free. Elite unlocks every live scanner,
              research tool, and advanced analytics feature without credit
              purchases.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                title: "Instant Calculations",
                desc: "Real-time odds conversion, Kelly sizing, and EV calculations at your fingertips.",
              },
              {
                title: "Clear Access",
                desc: "Free calculators stay accessible. Elite members get the complete live-data and analytics suite.",
              },
              {
                title: "Mobile Friendly",
                desc: "Access all tools on your phone at the sportsbook. Optimized for speed and accuracy.",
              },
            ].map((feature, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: idx * 0.1 }}
                viewport={{ once: true }}
                className="text-center"
              >
                <div className="w-12 h-12 rounded-full bg-[rgba(57,255,20,0.1)] flex items-center justify-center mx-auto mb-4">
                  <div className="w-6 h-6 rounded-full bg-[#39ff14]" />
                </div>
                <h3 className="font-bold text-white mb-2">{feature.title}</h3>
                <p className="text-sm text-white/50">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-4 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div
            className="absolute animate-orb"
            style={{
              bottom: "-30%",
              left: "30%",
              width: "60vw",
              height: "60vw",
              background:
                "radial-gradient(ellipse, rgba(57, 255, 20, 0.06) 0%, transparent 60%)",
              filter: "blur(80px)",
            }}
          />
        </div>

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl font-bold text-white mb-6">
              Ready to Level Up Your Betting?
            </h2>
            <p className="text-lg text-white/60 mb-8 max-w-2xl mx-auto">
              Get AI-powered picks, real-time +EV alerts, and advanced analytics
              with a ChalkPicks subscription.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/picks">
                <Button className="bg-[#39ff14] text-black hover:bg-[#39ff14]/90 px-8 py-3 text-base font-semibold">
                  View Today's Picks
                </Button>
              </Link>
              <Link href="/pricing">
                <Button
                  variant="outline"
                  className="border-white/20 text-white hover:bg-white/5 px-8 py-3 text-base font-semibold"
                >
                  See Pricing
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
