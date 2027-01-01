import { DISCORD_INVITE_URL } from "@/lib/links";
import { useAuth } from "@/_core/hooks/useAuth";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { isNil } from "@shared/utils";
import Navbar from "@/components/Navbar";
import { motion } from "framer-motion";
import {
  BarChart3,
  Trophy,
  Brain,
  ArrowRight,
  CheckCircle2,
  Star,
  Target,
  TrendingUp,
  Percent,
  Calculator,
  CloudLightning,
  Layers,
  Eye,
  Activity,
  Shield,
  Sparkles,
  Users,
  MessageCircle,
} from "lucide-react";
import NeonCard from "@/components/NeonCard";
import { HeroBackground } from "@/components/HeroBackground";
import { FadeIn } from "@/components/animations";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import AnnouncementBanner from "@/components/AnnouncementBanner";
import { useEffect, useRef, useState } from "react";

// Lazy-load Recharts to reduce TBT on initial page load
import DeferredHomeTicker from "@/components/DeferredHomeTicker";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

function isValidEmail(value: string): boolean {
  const at = value.indexOf("@");
  if (at <= 0 || at !== value.lastIndexOf("@") || value.includes(" ")) {
    return false;
  }
  const domain = value.slice(at + 1);
  const dot = domain.lastIndexOf(".");
  return dot > 0 && dot < domain.length - 1;
}

function AnimatedCounter({
  value,
  prefix = "",
  suffix = "",
  duration = 2,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          const start = Date.now();
          const step = () => {
            const elapsed = Date.now() - start;
            const progress = Math.min(elapsed / (duration * 1000), 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setDisplay(Math.round(value * eased));
            if (progress < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
      },
      { threshold: 0.3 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [value, duration]);

  return (
    <span ref={ref}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

function LiveDashboardPreview() {
  const { data: previewData, isLoading } = trpc.picks.preview.useQuery(
    undefined,
    {
      staleTime: 60_000,
    }
  );
  const pick = previewData?.pick;
  const confidence = !isNil(pick?.confidenceScore)
    ? `${pick.confidenceScore}%`
    : "—";
  const edge = !isNil(pick?.edgeScore)
    ? `${Number(pick.edgeScore).toFixed(1)}%`
    : "—";

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.8, delay: 0.6 }}
      className="relative max-w-md mx-auto"
    >
      <div
        className="absolute inset-0 rounded-2xl"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(57, 255, 20, 0.08) 0%, transparent 70%)",
          filter: "blur(40px)",
          transform: "scale(1.2)",
        }}
      />
      <div
        className="relative glass-card p-6 rounded-2xl border border-white/10"
        style={{
          background: "rgba(10, 10, 20, 0.85)",
          boxShadow:
            "0 24px 80px rgba(0, 0, 0, 0.6), 0 0 60px rgba(57, 255, 20, 0.04), inset 0 1px 0 rgba(255,255,255,0.06)",
        }}
      >
        <div className="flex items-center justify-between mb-5">
          <span className="text-xs font-semibold text-white/50 uppercase tracking-wider">
            Live Pick Preview
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-white/60 font-bold">
            {isLoading ? "LOADING" : pick ? "LIVE DATA" : "NO LIVE PREVIEW"}
          </span>
        </div>
        {pick ? (
          <>
            <div className="mb-5">
              <div className="text-lg font-bold text-white mb-1">
                {pick.awayTeam || "Away"} vs {pick.homeTeam || "Home"}
              </div>
              <div className="text-sm text-white/40">
                {pick.sportKey} · {pick.pickType} · {pick.recommendation}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center rounded-lg bg-white/5 p-3">
                <div className="text-xl font-bold text-[#39ff14]">
                  {confidence}
                </div>
                <div className="text-[10px] text-white/45 mt-0.5">
                  Model confidence
                </div>
              </div>
              <div className="text-center rounded-lg bg-white/5 p-3">
                <div className="text-xl font-bold text-[#f0b800]">{edge}</div>
                <div className="text-[10px] text-white/45 mt-0.5">
                  Estimated edge
                </div>
              </div>
            </div>
            <p className="text-[11px] text-white/40 mt-4">
              Scores are model outputs, not win probabilities or guarantees.
              Market coverage and freshness vary by source.
            </p>
          </>
        ) : (
          <div className="py-8 text-center text-sm text-white/50">
            {isLoading
              ? "Checking current pick data…"
              : "No current pick preview is available. Missing data is not replaced with sample picks."}
          </div>
        )}
        <div className="mt-4 pt-4 border-t border-white/5 flex justify-end">
          <Link
            href="/picks"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#39ff14]"
          >
            View picks <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

const features = [
  {
    icon: Brain,
    title: "AI Pick Engine",
    desc: "Models evaluate available statistical, matchup, and market inputs, with confidence and uncertainty context.",
    color: "#39ff14",
  },
  {
    icon: Percent,
    title: "+EV Finder",
    desc: "Scan real-time odds from tracked sportsbooks to surface positive expected value candidates. Use the math as a reference, not a guarantee.",
    color: "#f0b800",
  },
  {
    icon: TrendingUp,
    title: "Steam Move Detector",
    desc: "Detect sudden sharp money line movements the moment they happen. Follow the sharps, not the public.",
    color: "#60a5fa",
  },
  {
    icon: Eye,
    title: "Public Betting %",
    desc: "See where the public money is going on every game. Fade the public or follow the sharp money.",
    color: "#06b6d4",
  },
  {
    icon: Calculator,
    title: "Kelly Criterion Tool",
    desc: "Mathematically optimal bet sizing based on your edge and bankroll. Never over-bet or under-bet again.",
    color: "#39ff14",
  },
  {
    icon: CloudLightning,
    title: "Weather Impact Model",
    desc: "Real weather data integrated into NFL and MLB picks. Wind speed, temperature, and precipitation affect outcomes.",
    color: "#f0b800",
  },
  {
    icon: Layers,
    title: "Parlay Optimizer",
    desc: "AI-powered correlated parlay builder. Finds leg combinations that are statistically linked for higher combined win probability.",
    color: "#60a5fa",
  },
  {
    icon: BarChart3,
    title: "Advanced Backtesting",
    desc: "Phase 2 planned: historical strategy evaluation with documented data coverage, sample sizes, and cost assumptions.",
    color: "#a855f7",
  },
  {
    icon: Target,
    title: "CLV Tracker",
    desc: "Compare entry prices with matching closing market prices when available. CLV is a process metric, not a guarantee of profit.",
    color: "#06b6d4",
  },
];

const sportStats = [
  { label: "NFL", note: "Spreads, totals & props" },
  { label: "NBA", note: "Nightly slate coverage" },
  { label: "MLB", note: "Moneylines, runlines & props" },
  { label: "NHL", note: "Puck lines & totals" },
];

export default function Home() {
  const { isAuthenticated, user } = useAuth();
  const { data: subscription } = trpc.subscription.mySubscription.useQuery(
    undefined,
    {
      enabled: isAuthenticated,
    }
  );
  const hasFullAccess =
    user?.role === "admin" ||
    (subscription?.isActive && subscription?.tier !== "free");
  const { data: siteStats } = trpc.system.siteStats.useQuery(undefined, {
    staleTime: 60_000,
  });
  const [emailCapture, setEmailCapture] = useState("");
  const [emailSubscribed, setEmailSubscribed] = useState(false);
  const newsletterMutation = trpc.newsletter.subscribe.useMutation({
    onSuccess: () => {
      setEmailSubscribed(true);
      toast.success("You're in! Free daily picks coming to your inbox.");
    },
    onError: () => toast.error("Something went wrong. Try again."),
  });
  const handleEmailCapture = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = emailCapture.trim();
    if (!isValidEmail(normalizedEmail)) {
      toast.error("Enter a valid email.");
      return;
    }
    newsletterMutation.mutate({ email: normalizedEmail, source: "home" });
  };

  return (
    <div className="min-h-screen mobile-nav-page bg-background text-foreground">
      <Navbar />
      <AnnouncementBanner
        storageKey="cp_domain_migration_pro_v1"
        returningUsersOnly
        message="ChalkPicks is now on chalkpicks.live. Update your bookmark for the official site."
        ctaLabel="Open .pro"
        ctaHref="https://chalkpicks.live/"
        variant="cyan"
      />

      {/* ─── HERO SECTION ─── */}
      <section className="relative pt-28 pb-20 sm:pt-32 lg:pt-36 lg:pb-28 overflow-hidden">
        {/* Background effects */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 900px 700px at 50% 20%, rgba(57, 255, 20, 0.07) 0%, rgba(57, 255, 20, 0.02) 40%, transparent 100%)",
          }}
        />
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div
            className="absolute animate-orb"
            style={{
              top: "-20%",
              left: "10%",
              width: "60vw",
              height: "60vw",
              background:
                "radial-gradient(ellipse, rgba(57, 255, 20, 0.06) 0%, transparent 60%)",
              filter: "blur(80px)",
            }}
          />
          <div
            className="absolute animate-orb"
            style={{
              bottom: "-30%",
              right: "-10%",
              width: "50vw",
              height: "50vw",
              background:
                "radial-gradient(ellipse, rgba(59, 130, 246, 0.05) 0%, transparent 60%)",
              filter: "blur(80px)",
              animationDelay: "-7s",
            }}
          />
        </div>
        <div className="hidden md:block">
          <HeroBackground />
        </div>
        <div className="absolute inset-0 cyber-grid-bg opacity-30 pointer-events-none" />

        <div className="container relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left column — headline + CTA */}
            <div className="text-center lg:text-left">
              <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="mb-6"
              >
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-card-static text-xs font-semibold tracking-wide">
                  <span className="live-dot" />
                  <span style={{ color: "rgba(255, 255, 255, 0.7)" }}>
                    AI-Powered Sports Analytics Platform
                  </span>
                </div>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.1 }}
                className="font-display mb-6 leading-[1.05]"
                style={{ fontSize: "clamp(2.4rem, 5vw, 4.2rem)" }}
              >
                <span className="text-emerald-gradient">
                  AI Sports Betting Picks
                </span>
                <br />
                <span className="text-white">with </span>
                <span className="text-cyan-400">Quantitative Edge</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="mb-8 max-w-lg text-lg leading-relaxed mx-auto lg:mx-0"
                style={{ color: "rgba(255, 255, 255, 0.55)" }}
              >
                Real-time +EV detection, Monte Carlo backtesting, steam move
                tracking, Kelly Criterion sizing, and institutional-grade
                predictive modeling — all in one platform.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="flex flex-wrap items-center justify-center lg:justify-start gap-3 mb-8"
              >
                {isAuthenticated ? (
                  <Link href="/picks">
                    <button className="btn-premium text-sm sm:text-base px-6 sm:px-8 py-3 sm:py-4">
                      View Today's Picks <ArrowRight className="w-4 h-4" />
                    </button>
                  </Link>
                ) : (
                  <button
                    className="btn-premium text-sm sm:text-base px-6 sm:px-8 py-3 sm:py-4"
                    onClick={() => (window.location.href = "/signup")}
                  >
                    Start Winning Today <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <a
                  href={DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <button className="btn-outline-premium text-sm sm:text-base px-5 sm:px-6 py-3 sm:py-4 flex items-center gap-2">
                    <MessageCircle className="w-4 h-4" />
                    Join Discord
                  </button>
                </a>
                <Link href="/methodology">
                  <button className="btn-outline-premium text-sm sm:text-base px-5 sm:px-6 py-3 sm:py-4">
                    How It Works
                  </button>
                </Link>
              </motion.div>

              {/* Social proof badges */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="flex flex-wrap items-center justify-center lg:justify-start gap-4"
              >
                <div className="flex items-center gap-1.5 text-sm text-white/50">
                  <Users className="w-3.5 h-3.5 text-[#39ff14]" />
                  <span className="font-semibold text-white/70">
                    {siteStats ? siteStats.totalMembers.toLocaleString() : "—"}
                  </span>
                  <span>members</span>
                </div>
                <div className="w-px h-4 bg-white/10" />
                <div className="flex items-center gap-1.5 text-sm text-white/50">
                  <Star className="w-3.5 h-3.5 text-[#f0b800]" />
                  <span className="font-semibold text-white/70">Public</span>
                  <span>pick ledger</span>
                </div>
                <div className="w-px h-4 bg-white/10" />
                <div className="flex items-center gap-1.5 text-sm text-white/50">
                  <Brain className="w-3.5 h-3.5 text-[#60a5fa]" />
                  <span className="font-semibold text-white/70">
                    {siteStats
                      ? siteStats.totalPicksGenerated.toLocaleString()
                      : "—"}
                  </span>
                  <span>picks</span>
                </div>
              </motion.div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="text-xs mt-4"
                style={{ color: "rgba(255, 255, 255, 0.3)" }}
              >
                Free tools available · Pro from $9.99/mo · Cancel anytime
              </motion.p>
            </div>

            {/* Right column — Live dashboard preview */}
            <div className="hidden lg:block">
              <LiveDashboardPreview />
            </div>
          </div>
        </div>
      </section>

      {/* ─── LIVE TICKER ─── */}
      <div className="border-y border-white/5">
        <DeferredHomeTicker />
      </div>

      {/* ─── STATS BAR ─── */}
      <section className="py-6 relative">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[rgba(57,255,20,0.02)] to-transparent" />
        <div className="container relative z-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-12">
            <div className="text-center">
              <div className="font-display text-3xl lg:text-4xl text-[#39ff14] mb-1">
                <AnimatedCounter value={siteStats?.picksToday ?? 0} />
              </div>
              <div className="text-sm text-white/50">Today's AI Picks</div>
            </div>
            <div className="text-center">
              <div className="font-display text-3xl lg:text-4xl text-[#f0b800] mb-1">
                <AnimatedCounter
                  value={siteStats?.totalMembers ?? 0}
                  suffix=""
                />
              </div>
              <div className="text-sm text-white/50">Registered Members</div>
            </div>
            <div className="text-center">
              <div className="font-display text-3xl lg:text-4xl text-[#60a5fa] mb-1">
                <AnimatedCounter
                  value={siteStats ? Math.round(siteStats.winRate) : 0}
                  suffix="%"
                />
              </div>
              <div className="text-sm text-white/50">AI Win Rate</div>
            </div>
            <div className="text-center">
              <div className="font-display text-3xl lg:text-4xl text-[#06b6d4] mb-1">
                <AnimatedCounter
                  value={siteStats?.totalPicksGenerated ?? 0}
                  suffix=""
                />
              </div>
              <div className="text-sm text-white/50">Picks Generated</div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── TRANSPARENT RESULTS ─── */}
      <section className="py-24 relative">
        <div className="absolute inset-0 bg-mesh pointer-events-none" />
        <div className="container relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <FadeIn direction="left">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 mb-5 rounded-full glass-card-static text-xs font-semibold">
                <Trophy className="w-3.5 h-3.5 text-brand-gold" />
                <span className="text-white/60">Verified Track Record</span>
              </div>
              <h2 className="font-display text-4xl lg:text-5xl mb-5 leading-tight">
                <span className="text-emerald-gradient">Transparent</span>
                <span className="text-white"> Results</span>
              </h2>
              <p className="text-white/50 leading-relaxed mb-8 max-w-lg">
                Every pick is logged, timestamped, and graded automatically. No
                cherry-picking, no hindsight edits. Review the full history
                yourself on our Performance page.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {sportStats.map(s => (
                  <NeonCard key={s.label} className="p-4">
                    <div className="text-sm text-brand-gold font-bold mb-1">
                      {s.label}
                    </div>
                    <div className="text-xs text-white/50">{s.note}</div>
                    <div className="text-xs mt-1.5 text-brand-green font-semibold">
                      Auto-graded
                    </div>
                  </NeonCard>
                ))}
              </div>
              <Link
                href="/performance"
                className="inline-flex items-center gap-2 mt-6 text-sm text-[#39ff14] hover:text-[#39ff14]/80 transition-colors font-medium"
              >
                View Full Performance <ArrowRight className="w-4 h-4" />
              </Link>
            </FadeIn>

            <FadeIn direction="right">
              <NeonCard className="p-6 flex flex-col justify-center min-h-[300px]">
                <h3 className="text-lg font-semibold text-white mb-2">
                  Performance transparency
                </h3>
                <p className="text-sm text-white/55 mb-5">
                  Review settled picks, sample sizes, ROI methodology, and
                  closing-line value where verified ledger data is available.
                </p>
                <Link
                  href="/performance"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#39ff14]"
                >
                  View verified performance <ArrowRight className="w-4 h-4" />
                </Link>
              </NeonCard>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* ─── FEATURES GRID ─── */}
      <section className="py-24 relative">
        <div className="container relative z-10">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 mb-5 rounded-full glass-card-static text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-brand-green" />
              <span className="text-white/60">Professional-Grade Tools</span>
            </div>
            <h2 className="font-display text-4xl lg:text-5xl text-white mb-4">
              Everything You Need to{" "}
              <span className="text-emerald-gradient">Win</span>
            </h2>
            <p className="text-white/40 max-w-2xl mx-auto text-lg">
              The same tools used by professional bettors and sharp syndicates —
              now available to everyone.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.04 }}
              >
                <NeonCard className="p-6 h-full card-hover">
                  <div className="flex items-start gap-4">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{
                        background: `${f.color}10`,
                        border: `1px solid ${f.color}20`,
                      }}
                    >
                      <f.icon className="w-5 h-5" style={{ color: f.color }} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white mb-1.5">
                        {f.title}
                      </h3>
                      <p className="text-sm text-white/45 leading-relaxed">
                        {f.desc}
                      </p>
                    </div>
                  </div>
                </NeonCard>
              </motion.div>
            ))}
          </div>

          <div className="text-center mt-10">
            <Link href="/tools">
              <button className="btn-outline-premium">
                Explore All Tools <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* ─── HOW IT WORKS ─── */}
      <section className="py-24 relative border-t border-white/5">
        <div className="absolute inset-0 bg-mesh pointer-events-none opacity-50" />
        <div className="container relative z-10">
          <div className="text-center mb-16">
            <h2 className="font-display text-4xl lg:text-5xl text-white mb-4">
              How It <span className="text-gold-gradient">Works</span>
            </h2>
            <p className="text-white/40 max-w-xl mx-auto">
              From data to dollars in three simple steps.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              {
                step: "01",
                title: "AI Analyzes",
                desc: "Our model processes 50,000+ data points per game — odds, injuries, weather, sharp money, historical matchups.",
                color: "#39ff14",
              },
              {
                step: "02",
                title: "You Get Picks",
                desc: "Receive AI-generated picks with confidence scores, +EV edge, and optimal bet sizing via Kelly Criterion.",
                color: "#f0b800",
              },
              {
                step: "03",
                title: "Track & Win",
                desc: "Every pick is auto-graded against closing lines. Track your CLV, ROI, and bankroll growth in real-time.",
                color: "#60a5fa",
              },
            ].map((item, i) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="text-center"
              >
                <div
                  className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center font-display text-2xl"
                  style={{
                    background: `${item.color}08`,
                    border: `1px solid ${item.color}20`,
                    color: item.color,
                  }}
                >
                  {item.step}
                </div>
                <h3 className="font-bold text-lg text-white mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-white/45 leading-relaxed">
                  {item.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TRUST / NEWSLETTER ─── */}
      <section className="py-24">
        <div className="container">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 mb-5 rounded-full glass-card-static text-xs font-semibold">
              <Shield className="w-3.5 h-3.5 text-brand-green" />
              <span className="text-white/60">Transparent Pick Tracking</span>
            </div>
            <h2 className="font-display text-3xl lg:text-4xl text-white">
              Less Hype, More{" "}
              <span className="text-emerald-gradient">Proof</span>
            </h2>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl mx-auto mb-12">
            {[
              {
                value: siteStats
                  ? siteStats.totalMembers.toLocaleString()
                  : "—",
                label: "Registered Members",
                icon: Users,
                color: "#39ff14",
              },
              {
                value: siteStats
                  ? siteStats.totalPicksGenerated.toLocaleString()
                  : "—",
                label: "Picks Generated",
                icon: Brain,
                color: "#f0b800",
              },
              {
                value: "Public",
                label: "Pick Ledger",
                icon: Star,
                color: "#60a5fa",
              },
              {
                value: "Real Data",
                label: "Analytics",
                icon: Activity,
                color: "#06b6d4",
              },
            ].map(stat => (
              <NeonCard key={stat.label} className="p-5 text-center">
                <stat.icon
                  className="w-5 h-5 mx-auto mb-3"
                  style={{ color: stat.color }}
                />
                <div className="font-display text-2xl text-white mb-1">
                  {stat.value}
                </div>
                <div className="text-xs text-white/40">{stat.label}</div>
              </NeonCard>
            ))}
          </div>

          <div className="text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full glass-card-static">
              <span className="live-dot" />
              <span className="text-sm text-white/60">
                <strong className="text-brand-green">
                  {siteStats?.paidSubscribers ?? "—"}
                </strong>{" "}
                paid subscribers active
              </span>
            </div>
            <div className="max-w-lg mx-auto">
              <div className="rounded-2xl p-6 border border-[rgba(57,255,20,0.2)] bg-gradient-to-br from-[rgba(57,255,20,0.06)] to-transparent shadow-[0_0_40px_rgba(57,255,20,0.05)]">
                <p className="text-base font-bold text-white mb-1">
                  Get Today's Free AI Pick
                </p>
                <p className="text-sm text-white/40 mb-4">
                  Delivered every morning — free forever, no credit card needed
                </p>
                {emailSubscribed ? (
                  <div className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[rgba(57,255,20,0.08)] border border-[rgba(57,255,20,0.25)]">
                    <CheckCircle2 className="w-4 h-4 text-[#39ff14]" />
                    <span className="text-sm font-medium text-[#39ff14]">
                      You're in! Daily free pick coming to your inbox.
                    </span>
                  </div>
                ) : (
                  <form
                    onSubmit={handleEmailCapture}
                    className="flex flex-col gap-3 sm:flex-row"
                  >
                    <Input
                      type="email"
                      placeholder="your@email.com"
                      value={emailCapture}
                      onChange={e => setEmailCapture(e.target.value)}
                      aria-label="Email address for free daily pick"
                      autoComplete="email"
                      required
                      className="w-full min-w-0 bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-[#39ff14]/50 h-11 sm:flex-1"
                    />
                    <button
                      type="submit"
                      disabled={newsletterMutation.isPending}
                      className="btn-premium w-full px-6 py-2.5 text-sm font-semibold whitespace-nowrap h-11 sm:w-auto"
                    >
                      {newsletterMutation.isPending
                        ? "Sending..."
                        : "Get Free Pick"}
                    </button>
                  </form>
                )}
                <div className="flex items-center justify-center gap-4 mt-3">
                  <span className="text-xs text-white/50">✓ Free forever</span>
                  <span className="text-xs text-white/50">✓ No spam</span>
                  <span className="text-xs text-white/50">
                    ✓ Unsubscribe anytime
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── FINAL CTA ─── */}
      <section className="py-24 relative overflow-hidden">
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
        <div className="container relative z-10 text-center">
          <h2 className="font-display text-4xl lg:text-6xl mb-6 text-white leading-tight">
            Ready to Bet <span className="text-emerald-gradient">Smarter?</span>
          </h2>
          <p className="text-white/45 text-lg mb-10 max-w-lg mx-auto">
            Join thousands of members who use ChalkPicks to gain a real,
            mathematical edge over the sportsbooks.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-8">
            {hasFullAccess ? (
              <Link href="/dashboard">
                <button className="btn-premium text-base px-8 py-4">
                  Go to Dashboard <ArrowRight className="w-4 h-4" />
                </button>
              </Link>
            ) : isAuthenticated ? (
              <Link href="/pricing">
                <button className="btn-premium text-base px-8 py-4">
                  Upgrade to Pro <ArrowRight className="w-4 h-4" />
                </button>
              </Link>
            ) : (
              <button
                className="btn-premium text-base px-8 py-4"
                onClick={() => (window.location.href = "/signup")}
              >
                Get Started Free <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="mt-12 mb-8">
            <NewsletterSignup />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-white/35">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-brand-green" /> Secure
              Stripe checkout
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-brand-green" /> Cancel
              anytime
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-brand-green" /> Verified
              results
            </span>
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-white/5 py-16">
        <div className="container">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-10 pb-8 border-b border-white/5">
            <p className="text-sm text-white/50">
              Follow us for daily picks & alerts
            </p>
            <div className="flex items-center gap-3">
              {[
                { href: "https://facebook.com/chalkpicks", label: "Facebook" },
                { href: "https://x.com/chalkpickspro", label: "X" },
                {
                  href: "https://instagram.com/chalkpicks",
                  label: "Instagram",
                },
                { href: "https://youtube.com/@chalkpicks", label: "YouTube" },
                { href: "https://reddit.com/r/chalkpicks", label: "Reddit" },
              ].map(({ href, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex items-center justify-center w-9 h-9 rounded-full text-white/40 hover:text-lime-400 hover:bg-lime-400/10 transition-all duration-200 text-xs font-medium"
                >
                  {label[0]}
                </a>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-4 gap-10 mb-10">
            <div>
              <p className="text-sm font-bold text-white mb-3">ChalkPicks</p>
              <p className="text-sm text-white/40 leading-relaxed">
                Institutional-grade sports analysis and predictive modeling.
                Gain a mathematical edge with AI-driven player projections and
                market analysis.
              </p>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-4 text-white/70">
                Platform
              </h4>
              <div className="flex flex-col gap-2.5">
                <Link
                  href="/picks"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  AI Picks
                </Link>
                <Link
                  href="/ev-finder"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  +EV Finder
                </Link>
                <Link
                  href="/tools"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  Tools
                </Link>
                <Link
                  href="/performance"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  Performance
                </Link>
                <Link
                  href="/blog"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  Blog
                </Link>
              </div>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-4 text-white/70">
                Community
              </h4>
              <div className="flex flex-col gap-2.5">
                <Link
                  href="/leaderboard"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  Leaderboard
                </Link>
                <Link
                  href="/pricing"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  Pricing
                </Link>
                <a
                  href="https://discord.gg/chalkpicks"
                  target="_blank"
                  rel="noopener"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  Discord
                </a>
              </div>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-4 text-white/70">
                Legal
              </h4>
              <div className="flex flex-col gap-2.5">
                <Link
                  href="/terms"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  Terms of Service
                </Link>
                <Link
                  href="/privacy"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  Privacy Policy
                </Link>
                <Link
                  href="/responsible-gambling"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  Responsible Gambling
                </Link>
                <Link
                  href="/profile"
                  className="text-sm text-white/40 hover:text-lime-400 transition-colors"
                >
                  My Profile
                </Link>
              </div>
            </div>
          </div>
          <section
            aria-label="Important legal and informational notice"
            className="mb-8 rounded-xl border border-white/8 bg-white/[0.02] px-4 py-4 sm:px-5"
          >
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-white/55 mb-2">
              Important Information
            </h4>
            <p className="text-[11px] sm:text-xs leading-relaxed text-white/40">
              ChalkPicks is an independent sports analytics and research
              platform. We do not accept, place, transmit, or process wagers,
              operate a sportsbook or betting exchange, or hold customer funds.
              Our content, statistics, projections, picks, ratings, and tools
              are provided for informational and educational purposes only and
              are not financial, investment, legal, or gambling advice. Nothing
              on this website is a promise or guarantee of accuracy, a winning
              outcome, or profit. Sports data, odds, and other third-party
              information may be delayed, incomplete, or inaccurate; always
              verify current information independently before making decisions.
              Past performance is not indicative of future results. If you
              choose to wager with an independent third-party operator, you do
              so at your own risk and are responsible for complying with all
              applicable laws, age requirements, and location restrictions.
              Please gamble responsibly.
            </p>
            <p className="text-[11px] sm:text-xs leading-relaxed text-white/40 mt-2">
              ChalkPicks is not affiliated with, endorsed by, or sponsored by
              Pinnacle, PrizePicks, Underdog, DraftKings, FanDuel, or any
              professional sports league or governing body. All third-party
              names, trademarks, and logos are the property of their respective
              owners and are used only to identify their respective products or
              organizations.
            </p>
          </section>
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 pt-8 border-t border-white/5">
            <div className="text-xs text-white/45">
              © 2026 ChalkPicks Pro. All rights reserved. Analyze responsibly.
            </div>
            <div className="text-xs text-white/45">
              Predictive sports analysis involves uncertainty. Past performance
              does not guarantee future results.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
