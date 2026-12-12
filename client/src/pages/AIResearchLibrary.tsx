import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  ExternalLink,
  LockKeyhole,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BackButton } from "@/components/BackButton";

const topics = [
  [
    "Statistical arbitrage",
    "Cross-provider discrepancy, residuals, mean-reversion diagnostics, and overfit controls.",
    "https://escholarship.org/uc/item/4w1110bb",
  ],
  [
    "Bayesian probability",
    "Hierarchical team and player effects, posterior uncertainty, and posterior-predictive checks.",
    "https://mc-stan.org/docs/stan-users-guide/posterior-predictive-checks.html",
  ],
  [
    "Monte Carlo simulation",
    "Scenario distributions, predictive intervals, simulation error, and calibration.",
    "https://pmc.ncbi.nlm.nih.gov/articles/PMC9199346/",
  ],
  [
    "Player projections",
    "Opportunity-adjusted projections with partial pooling, quantiles, and time-ordered validation.",
    "https://faculty.wharton.upenn.edu/wp-content/uploads/2009/11/Shanejensen.traj09.pdf",
  ],
  [
    "Market-making and liquidity",
    "Quote dispersion proxies versus true order-book depth, impact, and resiliency.",
    "https://www.cmegroup.com/education/articles-and-reports/assessing-liquidity",
  ],
  [
    "Closing line value",
    "Timestamped entry-to-close diagnostics with matched rules, lines, and source snapshots.",
    "https://the-odds-api.com/historical-odds-data/",
  ],
  [
    "Correlated parlays",
    "Joint probabilities, latent game factors, copulas, and explicit abstention when unsupported.",
    "https://www.sciencedirect.com/science/article/pii/S0169207017300018",
  ],
  [
    "Injury intelligence",
    "Official availability states, change history, freshness, and non-diagnostic uncertainty.",
    "https://www.nba.com/players/injury-report",
  ],
  [
    "Real-time line movement",
    "Append-only changes, point versus price movement, sequence gaps, and stale suppression.",
    "https://developer.sportradar.com/odds/v1/reference/oc-regular-sport-event-change-log",
  ],
  [
    "Prediction-market inefficiencies",
    "Calibration gaps, bid/ask-aware diagnostics, rules, settlement sources, and time-to-expiry.",
    "https://docs.kalshi.com/getting_started/quick_start_market_data",
  ],
];

export default function AIResearchLibrary() {
  const [query, setQuery] = useState("");
  useEffect(() => {
    document.title = "AI Sports Analytics Research Library | ChalkPicks Pro";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        "A cited, read-only research library covering statistical arbitrage, Bayesian models, simulations, player projections, CLV, liquidity, injuries, line movement, parlays, and prediction markets."
      );
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle
      ? topics.filter(([title, summary]) =>
          `${title} ${summary}`.toLowerCase().includes(needle)
        )
      : topics;
  }, [query]);

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <BackButton />
        <div className="mt-8 max-w-3xl">
          <Badge className="mb-4 border-emerald-700 bg-emerald-500/10 text-emerald-300">
            <BookOpen className="mr-2 h-3.5 w-3.5" /> Research library
          </Badge>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            The evidence layer behind ChalkPicks Pro
          </h1>
          <p className="mt-4 text-lg leading-8 text-slate-300">
            A practical, source-linked library for calibrated sports analytics.
            Research outputs are estimates and diagnostics, not guarantees or
            instructions to place wagers or trades.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Card className="border-emerald-900/60 bg-emerald-950/20">
            <CardContent className="p-5">
              <ShieldCheck className="mb-3 h-5 w-5 text-emerald-400" />
              <p className="font-semibold">Point-in-time data</p>
              <p className="mt-1 text-sm text-slate-400">
                Every model result should carry its source, age, cutoff, and
                model version.
              </p>
            </CardContent>
          </Card>
          <Card className="border-slate-800 bg-slate-900/60">
            <CardContent className="p-5">
              <LockKeyhole className="mb-3 h-5 w-5 text-amber-400" />
              <p className="font-semibold">Read-only by design</p>
              <p className="mt-1 text-sm text-slate-400">
                No sportsbook, wallet, prediction-market, payment, or credential
                actions belong in this layer.
              </p>
            </CardContent>
          </Card>
          <Card className="border-slate-800 bg-slate-900/60">
            <CardContent className="p-5">
              <BookOpen className="mb-3 h-5 w-5 text-blue-400" />
              <p className="font-semibold">Validate before scaling</p>
              <p className="mt-1 text-sm text-slate-400">
                Use walk-forward splits, calibration, uncertainty, and
                abstention instead of unsupported certainty.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="mt-10 flex max-w-xl items-center gap-3">
          <Search className="h-5 w-5 text-slate-500" />
          <Input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search a research domain..."
            className="border-slate-700 bg-slate-900 text-white"
          />
        </div>

        <section className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.map(([title, summary, source], index) => (
            <Card
              key={title}
              className="border-slate-800 bg-slate-900/70 transition-colors hover:border-emerald-800"
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                  <CardTitle className="text-xl">
                    {String(index + 1).padStart(2, "0")} · {title}
                  </CardTitle>
                  <a
                    href={source}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open source for ${title}`}
                    className="text-slate-500 hover:text-emerald-400"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-6 text-slate-300">{summary}</p>
                <a
                  href={source}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex text-xs text-emerald-400 hover:text-emerald-300"
                >
                  Open primary source <ExternalLink className="ml-1 h-3 w-3" />
                </a>
              </CardContent>
            </Card>
          ))}
        </section>

        <p className="mt-10 border-t border-slate-800 pt-5 text-sm text-slate-500">
          The full implementation library, formulas, validation metrics,
          freshness rules, and the proposed 24-hour internal AI review mode are
          maintained in the project research documentation. Synthetic or
          sanitized review access must expire automatically and never bypass
          subscriptions, admin controls, or financial safeguards.
        </p>
      </div>
    </main>
  );
}
