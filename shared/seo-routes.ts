/**
 * Shared per-route SEO metadata.
 * Used by the client-side head manager (useRouteSEO) and the
 * server-side bot pre-rendering middleware (server/prerender.ts).
 */
import { LEARN_PAGES_META } from "./learnPagesMeta";

export interface RouteSEOEntry {
  path: string;
  title: string;
  description: string;
  /** Included in sitemap.xml */
  sitemap?: boolean;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly";
  priority?: number;
}

export const SITE_URL = "https://chalkpicks.live";

export const routeSEO: RouteSEOEntry[] = [
  {
    path: "/",
    title: "AI Betting Analytics & +EV Finder | ChalkPicks Sports Picks",
    description:
      "AI betting analytics platform with +EV finder, steam move detection, CLV tracker, and arbitrage finder. Get data-driven sports picks with confidence scores for NFL, NBA, MLB & NHL.",
    sitemap: true,
    changefreq: "daily",
    priority: 1.0,
  },
  {
    path: "/picks",
    title:
      "Today's AI Sports Betting Picks with Confidence Scores | ChalkPicks",
    description:
      "Daily AI-generated sports betting picks for NFL, NBA, MLB & NHL with confidence scores, edge ratings, and detailed analysis. Updated every morning.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.9,
  },
  {
    path: "/daily-picks",
    title: "Daily AI Picks Archive — Past Results by Date | ChalkPicks",
    description:
      "Browse the complete archive of ChalkPicks AI sports betting picks by date. Full transparency on wins, losses, and performance for NFL, NBA, MLB & NHL.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/nfl-picks",
    title: "NFL AI Picks Today — Spreads, Totals & Props | ChalkPicks",
    description:
      "Free and premium NFL AI picks with confidence scores. Data-driven NFL spreads, totals, moneylines and player props analyzed by machine learning models.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/nba-picks",
    title: "NBA AI Picks Today — Spreads, Totals & Player Props | ChalkPicks",
    description:
      "Daily NBA AI picks backed by machine learning. Get NBA spreads, totals, and player prop picks with confidence scores and edge ratings.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/mlb-picks",
    title: "MLB AI Picks Today — Moneylines, Run Lines & Totals | ChalkPicks",
    description:
      "AI-powered MLB picks updated daily. Moneyline, run line, and totals picks with pitcher analysis, confidence scores, and expected value ratings.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/nhl-picks",
    title: "NHL AI Picks Today — Puck Lines, Totals & Moneylines | ChalkPicks",
    description:
      "Machine learning NHL picks for every slate. Puck line, moneyline, and totals picks with confidence scores, goalie analysis, and edge ratings.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/ncaaf-picks",
    title: "NCAAF Picks Today — College Football AI Predictions | ChalkPicks",
    description:
      "AI-powered NCAAF picks using SP+ ratings, recruiting data, and tempo metrics. Daily college football predictions with confidence scores and edge ratings.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/ncaab-picks",
    title: "NCAAB Picks Today — College Basketball AI Picks | ChalkPicks",
    description:
      "AI-powered NCAAB picks using KenPom ratings, tempo analysis, and ATS trends. Daily college basketball predictions and March Madness picks.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/mma-picks",
    title: "MMA Picks Today — UFC & Bellator AI Predictions | ChalkPicks",
    description:
      "AI-powered MMA picks analyzing fighter stats, striking accuracy, grappling metrics, and historical matchup data for UFC and Bellator events.",
    sitemap: true,
    changefreq: "weekly",
    priority: 0.7,
  },
  {
    path: "/soccer-picks",
    title: "Soccer Picks Today — EPL, MLS & Champions League AI | ChalkPicks",
    description:
      "AI-powered soccer picks for EPL, MLS, Champions League, and more. Daily predictions with expected goals, form analysis, and edge scores.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/stats",
    title: "Live Sports Stats & Scores Dashboard | ChalkPicks",
    description:
      "Real-time sports stats, live scores, and game data for NFL, NBA, MLB & NHL. Track games and betting-relevant metrics in one dashboard.",
    sitemap: true,
    changefreq: "hourly",
    priority: 0.8,
  },
  {
    path: "/ev-finder",
    title:
      "+EV Bet Finder — Real-Time Positive Expected Value Bets | ChalkPicks",
    description:
      "Compare available odds across supported sportsbook feeds with estimated fair probabilities to evaluate potential positive expected value (+EV) opportunities.",
    sitemap: true,
    changefreq: "hourly",
    priority: 0.9,
  },
  {
    path: "/arbitrage",
    title: "Sports Betting Arbitrage Finder | ChalkPicks",
    description:
      "Find potential sportsbook price discrepancies and calculate theoretical hedge stakes. Real outcomes depend on current prices, accepted limits, fees, and matching settlement rules.",
    sitemap: true,
    changefreq: "hourly",
    priority: 0.9,
  },
  {
    path: "/prop-builder",
    title: "AI Player Prop Builder — Over/Under Prop Analysis | ChalkPicks",
    description:
      "Build winning player prop bets with AI analysis. Over/under recommendations with hit rates, matchup data, and confidence scores.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/parlay-builder",
    title: "AI Parlay Builder — Smart Correlated Parlays | ChalkPicks",
    description:
      "Build smarter parlays with AI correlation analysis. Maximize payout potential while understanding true combined probability.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/line-movement",
    title: "Line Movement Tracker — Steam Moves & Sharp Money | ChalkPicks",
    description:
      "Track real-time line movement and detect steam moves the moment sharp money hits. Follow the sharps, not the public.",
    sitemap: true,
    changefreq: "hourly",
    priority: 0.7,
  },
  {
    path: "/correlation-finder",
    title: "SGP Correlation Finder — Same Game Parlay Analysis | ChalkPicks",
    description:
      "Find hidden correlations for same-game parlays with historical hit rates. Build mathematically sound SGPs.",
    sitemap: true,
    changefreq: "weekly",
    priority: 0.6,
  },
  {
    path: "/clv-tracker",
    title: "CLV Tracker — Closing Line Value Tracking | ChalkPicks",
    description:
      "Track your closing line value (CLV) to measure true betting skill. The metric every professional bettor monitors.",
    sitemap: true,
    changefreq: "weekly",
    priority: 0.6,
  },
  {
    path: "/backtesting",
    title: "Betting Strategy Backtesting Engine | ChalkPicks",
    description:
      "Backtest sports betting strategies against historical data. Validate systems before risking real money.",
    sitemap: true,
    changefreq: "weekly",
    priority: 0.7,
  },
  {
    path: "/tools",
    title:
      "Sports Betting Power Tools — EV, Arbitrage, Props & More | ChalkPicks",
    description:
      "The complete sports betting toolkit: +EV finder, arbitrage scanner, prop builder, line movement tracker, CLV tracker, and parlay builder.",
    sitemap: true,
    changefreq: "weekly",
    priority: 0.8,
  },
  {
    path: "/pricing",
    title: "ChalkPicks Pricing — Free & Premium AI Betting Plans",
    description:
      "Simple pricing for AI sports betting analytics. Start free, upgrade for full access to AI picks, +EV finder, arbitrage scanner, and premium tools.",
    sitemap: true,
    changefreq: "weekly",
    priority: 0.9,
  },
  {
    path: "/leaderboard",
    title: "Bettor Leaderboard — Top Performing Members | ChalkPicks",
    description:
      "See the top-performing bettors on ChalkPicks ranked by ROI, win rate, and units won.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/sportsbooks",
    title: "Sportsbook Directory — Operator Terms & Availability | ChalkPicks",
    description:
      "Review operator information and compare available markets. Promotions, licensing, odds, and eligibility vary by jurisdiction; verify current details with each operator.",
    sitemap: true,
    changefreq: "weekly",
    priority: 0.6,
  },
  {
    path: "/kalshi",
    title: "Kalshi Prediction Markets Analytics | ChalkPicks",
    description:
      "Analytics for Kalshi prediction markets. Find value in event contracts with data-driven analysis.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.6,
  },
  {
    path: "/blog",
    title:
      "Sports Betting Analytics Blog — Strategy & AI Insights | ChalkPicks",
    description:
      "Advanced sports betting strategy, +EV concepts, bankroll management, and AI betting analytics from the ChalkPicks team.",
    sitemap: true,
    changefreq: "weekly",
    priority: 0.8,
  },
  {
    path: "/signup",
    title: "Create Your Free ChalkPicks Account | AI Sports Betting Analytics",
    description:
      "Sign up free for ChalkPicks and get AI sports picks, +EV alerts, and betting analytics tools.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/login",
    title: "Sign In to ChalkPicks",
    description:
      "Log in to your ChalkPicks account to access AI picks and betting tools.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.5,
  },
  // /learn/* pages: title/description come from the shared LEARN_PAGES_META
  // array (shared/learnPagesMeta.ts) rather than being repeated here.
  ...LEARN_PAGES_META.map(
    (page): RouteSEOEntry => ({
      path: page.path,
      title: page.title,
      description: page.description,
      sitemap: true,
      changefreq: "monthly",
      priority: 0.7,
    })
  ),
  {
    path: "/free-pick",
    title: "Free Daily AI Sports Pick with Full Analysis | ChalkPicks",
    description:
      "Get one free AI sports pick every day with confidence score, edge rating, and full analysis. No account needed.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.9,
  },
  {
    path: "/tools/kelly-calculator",
    title: "Kelly Criterion Calculator for Sports Betting | ChalkPicks",
    description:
      "Free Kelly Criterion calculator. Calculate optimal bet sizing to maximize bankroll growth while managing risk.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.8,
  },
  {
    path: "/tools/ev-calculator",
    title: "Expected Value (EV) Calculator for Sports Betting | ChalkPicks",
    description:
      "Free EV calculator. Find +EV bets by comparing market odds to true probabilities and calculate expected profit.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.8,
  },
  {
    path: "/tools/odds-calculator",
    title:
      "Odds Calculator — Convert American, Decimal & Fractional Odds | ChalkPicks",
    description:
      "Free sports betting odds calculator. Convert American, decimal, and fractional odds instantly. Calculate implied probability and payout.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.8,
  },
  {
    path: "/tools/roi-calculator",
    title: "Sports Betting ROI Calculator — Track Your Returns | ChalkPicks",
    description:
      "Free ROI calculator for sports bettors. Calculate return on investment, profit/loss, and long-term performance across your betting history.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.8,
  },
  {
    path: "/tools/bankroll-manager",
    title:
      "Sports Betting Bankroll Manager — Track & Protect Your Bankroll | ChalkPicks",
    description:
      "Free bankroll management tool for sports bettors. Set unit sizes, track deposits and withdrawals, and visualize bankroll growth over time.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.8,
  },
  {
    path: "/tools/parlay-calculator",
    title: "Parlay Calculator — Calculate Parlay Odds & Payouts | ChalkPicks",
    description:
      "Free parlay calculator. Add multiple legs and instantly calculate combined odds, true probability, and potential payout for any parlay.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.8,
  },
  {
    path: "/tools/devig-calculator",
    title: "Devig Calculator — Remove Vig & Find True Odds | ChalkPicks",
    description:
      "Free devig calculator. Remove the sportsbook's vig from any line to find the true no-vig probability and fair odds.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.7,
  },
  {
    path: "/performance",
    title: "AI Picks Track Record — Verified Win Rate & ROI | ChalkPicks",
    description:
      "Full transparency on ChalkPicks AI pick performance. View verified win rate, ROI, units won, and graded results.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.9,
  },
  {
    path: "/ai-leaderboard",
    title: "AI Picks Leaderboard — Win Rates by Sport | ChalkPicks",
    description:
      "See ChalkPicks AI performance leaderboard — win rates, streaks, and ROI by sport. Track which sports our AI model performs best on in real-time.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.85,
  },
  {
    path: "/free-picks",
    title: "Free Sports Betting Picks Today — AI-Powered | ChalkPicks",
    description:
      "Browse AI-assisted sports picks and analysis across supported leagues. Review each pick’s timestamp, market data, confidence context, and verification status.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.95,
  },
  {
    path: "/strategy-builder",
    title:
      "AI Betting Strategy Builder — Build & Backtest Custom Strategies | ChalkPicks",
    description:
      "Build, configure, and backtest custom sports betting strategies with AI. Define your edge, set filters, and simulate performance before risking real money.",
    sitemap: true,
    changefreq: "weekly",
    priority: 0.85,
  },
  {
    path: "/tools/free-bet-converter",
    title:
      "Free Bet Converter — Convert Sportsbook Promos to Cash | ChalkPicks",
    description:
      "Estimate the hedge stake and modeled net result for a stake-not-returned sportsbook free bet. Results depend on current prices, offer terms, fees, and matching settlement rules.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.8,
  },
  {
    path: "/tools/middles-finder",
    title:
      "Middles Finder — Find Middle Opportunities in Sports Betting | ChalkPicks",
    description:
      "Find middle opportunities where you can win both sides of a bet. Calculate the middle window, probability, and expected value for any game.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.8,
  },
  {
    path: "/guides",
    title:
      "Sports Betting Guides — Free Strategy Guides for Bettors | ChalkPicks",
    description:
      "Free sports betting strategy guides covering +EV betting, bankroll management, arbitrage, Kelly Criterion, line shopping, and more.",
    sitemap: true,
    changefreq: "weekly",
    priority: 0.85,
  },
  {
    path: "/public-betting",
    title:
      "Public Betting Percentages — Where Is the Money Going? | ChalkPicks",
    description:
      "Track public betting percentages across all sports. See bet % vs money %, identify sharp vs public splits, and find reverse line movement signals.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.9,
  },
  {
    path: "/results",
    title: "AI Pick Results & Track Record — Verified Win Rate | ChalkPicks",
    description:
      "Full transparency on ChalkPicks AI pick results. View every graded pick with win/loss outcomes, confidence scores, and 30-day performance calendar.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.95,
  },
  {
    path: "/verify",
    title:
      "Pick Verification Ledger — Cryptographic Proof of Pre-Game Locks | ChalkPicks",
    description:
      "Verify every ChalkPicks AI pick was locked before game start with SHA-256 hash proof. Full transparency, zero manipulation.",
    sitemap: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/responsible-gambling",
    title: "Responsible Gambling — Resources & Self-Exclusion | ChalkPicks",
    description:
      "ChalkPicks is committed to responsible gambling. Access self-exclusion tools, problem gambling resources, and bankroll management guidelines.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/methodology",
    title:
      "Our AI Methodology — How ChalkPicks Models Generate Picks | ChalkPicks",
    description:
      "Deep dive into ChalkPicks AI methodology: ensemble models, CLV tracking, Elo ratings, Monte Carlo simulations, and edge detection algorithms.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.85,
  },
  {
    path: "/research",
    title: "AI Sports Analytics Research Library | ChalkPicks Pro",
    description:
      "Read cited research on statistical arbitrage, Bayesian models, simulations, player projections, CLV, liquidity, injuries, line movement, parlays, and prediction markets.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.8,
  },
  {
    path: "/how-it-works",
    title: "How ChalkPicks Works — From Data to Profitable Picks | ChalkPicks",
    description:
      "Learn how ChalkPicks transforms real-time odds data into AI-powered betting picks. Odds ingestion, model scoring, CLV verification, and delivery.",
    sitemap: true,
    changefreq: "monthly",
    priority: 0.85,
  },
];

/** Blog post slugs for sitemap + prerender (metadata lives in client/src/data/blog-posts.ts) */
export const blogSlugs: { slug: string; title: string; description: string }[] =
  [
    {
      slug: "best-ai-sports-betting-tools-2026",
      title:
        "Best AI Sports Betting Tools 2026: Revolutionizing How We Bet | ChalkPicks Blog",
      description:
        "Discover the top AI sports betting tools of 2026. Learn how machine learning, +EV finders, and predictive models are giving bettors a massive edge.",
    },
    {
      slug: "what-is-plus-ev-betting",
      title: "What is +EV Betting and How to Find +EV Bets | ChalkPicks Blog",
      description:
        "Learn how positive expected value (+EV) works, how to compare prices with estimated probabilities, and how to evaluate market quality.",
    },
    {
      slug: "how-to-find-arbitrage-bets",
      title: "How to Find Arbitrage Bets in Sports Betting | ChalkPicks Blog",
      description:
        "Learn the mechanics of arbitrage betting and how to evaluate potential opportunities before lines move.",
    },
    {
      slug: "sports-betting-bankroll-management",
      title: "Sports Betting Bankroll Management Strategy | ChalkPicks Blog",
      description:
        "The ultimate guide to bankroll management. Learn about unit sizing, the Kelly Criterion, and how to protect your bankroll from variance.",
    },
    {
      slug: "ai-picks-vs-handicappers",
      title:
        "AI Sports Picks vs Human Handicappers: Which is Better? | ChalkPicks Blog",
      description:
        "An objective comparison between AI sports betting models and traditional human handicappers. Discover why machine learning is taking over the industry.",
    },
    {
      slug: "edge-score-explained-a-bettors-complete-guide",
      title:
        "Edge Score Explained: A Bettor's Complete Guide | ChalkPicks Blog",
      description:
        "Learn what edge score means in sports betting, how to calculate it, and how to use it to find profitable bets with AI-powered tools.",
    },
    {
      slug: "prop-bet-sites-5-alternatives",
      title: "Top 5 Prop Bet Sites Alternatives 2026 | ChalkPicks Blog",
      description:
        "Discover the best prop bet site alternatives in 2026. Compare features, odds, and bonuses to find the right platform for player prop betting.",
    },
    {
      slug: "public-betting-percentages-a-complete-bettors-guide",
      title:
        "Public Betting Percentages: A Complete Bettor's Guide | ChalkPicks Blog",
      description:
        "Understand public betting percentages and how to use them to fade the public, identify sharp money, and gain an edge in sports betting.",
    },
    {
      slug: "closing-line-value-clv-explained",
      title:
        "Closing Line Value (CLV) Explained: The #1 Metric for Profitable Bettors | ChalkPicks Blog",
      description:
        "Learn what Closing Line Value is, why sharp bettors obsess over it, and how to track CLV to measure your betting edge over time.",
    },
    {
      slug: "steam-moves-in-sports-betting",
      title:
        "Steam Moves in Sports Betting: How to Follow Sharp Money | ChalkPicks Blog",
      description:
        "Understand what steam moves are, how to detect them, and how following sharp money action can give you a significant edge.",
    },
    {
      slug: "kelly-criterion-sports-betting-calculator",
      title:
        "Kelly Criterion Calculator for Sports Betting: Optimal Bet Sizing | ChalkPicks Blog",
      description:
        "Master the Kelly Criterion formula for sports betting. Learn how to calculate optimal bet size and avoid common sizing mistakes.",
    },
  ];

export function getRouteSEO(path: string): RouteSEOEntry | undefined {
  const normalized = path.replace(/\/+$/, "") || "/";
  return routeSEO.find(r => r.path === normalized);
}
