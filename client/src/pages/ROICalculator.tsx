import { useMemo, useState } from "react";
import { Link } from "wouter";
import Navbar from "@/components/Navbar";
import { PageMeta } from "@/components/PageMeta";
import {
  HowToJsonLd,
  BreadcrumbJsonLd,
  FaqJsonLd,
} from "@/components/seo/schema-jsonld";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ArrowLeft, TrendingDown, TrendingUp } from "lucide-react";
import { calculateRoiScenario } from "@shared/oddsMath";

const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);

const numberFromInput = (value: string) =>
  value.trim() === "" ? Number.NaN : Number(value);

export default function ROICalculator() {
  const [startingBankroll, setStartingBankroll] = useState("1000");
  const [totalWagered, setTotalWagered] = useState("2000");
  const [netProfitLoss, setNetProfitLoss] = useState("100");
  const [averageOdds, setAverageOdds] = useState("-110");
  const [unitSize, setUnitSize] = useState("25");
  const [expectedWinRate, setExpectedWinRate] = useState("55");

  const metrics = useMemo(
    () =>
      calculateRoiScenario({
        startingBankroll: numberFromInput(startingBankroll),
        totalWagered: numberFromInput(totalWagered),
        netProfitLoss: numberFromInput(netProfitLoss),
        averageAmericanOdds: numberFromInput(averageOdds),
        averageUnitSize: numberFromInput(unitSize),
        expectedWinRatePercent: numberFromInput(expectedWinRate),
      }),
    [
      startingBankroll,
      totalWagered,
      netProfitLoss,
      averageOdds,
      unitSize,
      expectedWinRate,
    ]
  );

  const profitIsPositive = (metrics?.currentBankroll ?? 0) >= numberFromInput(startingBankroll);

  return (
    <div className="min-h-screen bg-background">
      <PageMeta pathname="/tools/roi-calculator" />
      <HowToJsonLd
        name="How to Calculate Sports Betting ROI"
        description="Calculate historical betting ROI from net profit and amount wagered, then model a separate flat-stake scenario."
        totalTime="PT2M"
        steps={[
          {
            name: "Enter your starting bankroll",
            text: "Enter the account balance before the period you are measuring.",
          },
          {
            name: "Enter total amount wagered and net profit or loss",
            text: "Use the total amount risked on settled bets and the net result after those bets.",
          },
          {
            name: "Enter average odds, unit size, and estimated win rate",
            text: "These assumptions are used only for the separate 100-bet scenario and break-even calculation.",
          },
          {
            name: "Review the results",
            text: "Historical ROI uses net profit or loss divided by amount wagered. The 100-bet scenario is an illustration, not a forecast.",
          },
        ]}
      />
      <FaqJsonLd
        faqs={[
          {
            question: "How is sports betting ROI calculated?",
            answer:
              "ROI is net profit or loss divided by the total amount risked, multiplied by 100. For example, $100 net profit on $2,000 wagered is 5% ROI.",
          },
          {
            question: "Is betting ROI calculated using starting bankroll?",
            answer:
              "This calculator uses amount wagered as the denominator so results remain comparable across bankroll sizes. Starting bankroll is used only to estimate the ending balance and unit exposure.",
          },
          {
            question: "How is break-even win rate calculated?",
            answer:
              "For fixed decimal odds, break-even probability is 1 divided by decimal odds. At -110 American odds, that is approximately 52.38%. Actual break-even varies with the odds you receive.",
          },
          {
            question: "Does the 100-bet scenario predict future results?",
            answer:
              "No. It is a simple illustration using the entered average odds, unit size, and estimated win rate. Actual results vary, and the estimate excludes pushes, changing odds, fees, and other market conditions.",
          },
          {
            question: "Does this calculator recommend a unit size?",
            answer:
              "No. It reports the exposure implied by the unit size you enter. There is no universally suitable stake size; risk depends on the individual and the uncertainty in probability estimates.",
          },
        ]}
      />
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://chalkpicks.live" },
          { name: "Tools", url: "https://chalkpicks.live/tools" },
          {
            name: "ROI Calculator",
            url: "https://chalkpicks.live/tools/roi-calculator",
          },
        ]}
      />
      <Navbar />

      <main className="pt-20 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <Link href="/tools">
            <Button
              variant="ghost"
              size="sm"
              className="mb-6 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> All Tools
            </Button>
          </Link>

          <header className="mb-8 text-center">
            <h1 className="text-4xl font-bold text-foreground">
              Sports Betting ROI Calculator
            </h1>
            <p className="mt-2 text-muted-foreground max-w-2xl mx-auto">
              Measure returns against the amount risked, check the break-even
              rate at your average odds, and model a clearly labeled 100-bet
              scenario.
            </p>
          </header>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-slate-700 bg-slate-800/50">
              <CardHeader>
                <CardTitle className="text-emerald-400">Your inputs</CardTitle>
                <CardDescription>
                  Use settled results and enter net profit or loss after the
                  period being measured.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="starting-bankroll" className="text-slate-300">
                    Starting bankroll ($)
                  </Label>
                  <Input
                    id="starting-bankroll"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={startingBankroll}
                    onChange={event => setStartingBankroll(event.target.value)}
                    className="mt-1 bg-slate-700/50 border-slate-600 text-white"
                  />
                </div>
                <div>
                  <Label htmlFor="total-wagered" className="text-slate-300">
                    Total amount wagered / risked ($)
                  </Label>
                  <Input
                    id="total-wagered"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={totalWagered}
                    onChange={event => setTotalWagered(event.target.value)}
                    className="mt-1 bg-slate-700/50 border-slate-600 text-white"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Enter the stakes risked, not the total payouts returned.
                  </p>
                </div>
                <div>
                  <Label htmlFor="net-profit-loss" className="text-slate-300">
                    Net profit / loss ($)
                  </Label>
                  <Input
                    id="net-profit-loss"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    value={netProfitLoss}
                    onChange={event => setNetProfitLoss(event.target.value)}
                    className="mt-1 bg-slate-700/50 border-slate-600 text-white"
                  />
                </div>
                <div>
                  <Label htmlFor="average-odds" className="text-slate-300">
                    Average American odds
                  </Label>
                  <Input
                    id="average-odds"
                    type="number"
                    step="1"
                    value={averageOdds}
                    onChange={event => setAverageOdds(event.target.value)}
                    className="mt-1 bg-slate-700/50 border-slate-600 text-white"
                  />
                </div>
                <div>
                  <Label htmlFor="unit-size" className="text-slate-300">
                    Average unit / stake ($)
                  </Label>
                  <Input
                    id="unit-size"
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    value={unitSize}
                    onChange={event => setUnitSize(event.target.value)}
                    className="mt-1 bg-slate-700/50 border-slate-600 text-white"
                  />
                </div>
                <div>
                  <Label htmlFor="estimated-win-rate" className="text-slate-300">
                    Estimated win rate (%)
                  </Label>
                  <Input
                    id="estimated-win-rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={expectedWinRate}
                    onChange={event => setExpectedWinRate(event.target.value)}
                    className="mt-1 bg-slate-700/50 border-slate-600 text-white"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    This is an assumption for the 100-bet scenario, not a win
                    rate inferred from the dollar totals above.
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card className="border-slate-700 bg-slate-800/50">
                <CardHeader>
                  <CardTitle className="text-blue-400">
                    Historical performance
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Estimated current bankroll</span>
                    <span className="text-2xl font-bold text-white">
                      {metrics ? money(metrics.currentBankroll) : "—"}
                    </span>
                  </div>
                  <div className="border-t border-slate-700 pt-4 flex justify-between items-center">
                    <span className="text-slate-400">Net profit / loss</span>
                    <div className="flex items-center gap-2">
                      {numberFromInput(netProfitLoss) >= 0 ? (
                        <TrendingUp className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <TrendingDown className="w-5 h-5 text-red-400" />
                      )}
                      <span className={`text-2xl font-bold ${numberFromInput(netProfitLoss) >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                        {metrics ? money(numberFromInput(netProfitLoss)) : "—"}
                      </span>
                    </div>
                  </div>
                  <div className="border-t border-slate-700 pt-4 flex justify-between items-center">
                    <span className="text-slate-400">ROI on amount wagered</span>
                    <span className={`text-2xl font-bold ${(metrics?.roiPercent ?? 0) >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {metrics?.roiPercent === null || !metrics
                        ? "—"
                        : `${metrics.roiPercent.toFixed(2)}%`}
                    </span>
                  </div>
                  <div className="border-t border-slate-700 pt-4 flex justify-between items-center">
                    <span className="text-slate-400">Estimated bet count</span>
                    <span className="text-xl font-semibold text-slate-200">
                      {metrics ? metrics.estimatedBetCount.toFixed(1) : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Unit exposure vs. starting bankroll</span>
                    <span className="text-xl font-semibold text-slate-200">
                      {metrics?.unitExposurePercent === null || !metrics
                        ? "—"
                        : `${metrics.unitExposurePercent.toFixed(2)}%`}
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-700 bg-slate-800/50">
                <CardHeader>
                  <CardTitle className="text-amber-400">
                    100-bet scenario
                  </CardTitle>
                  <CardDescription>
                    Flat stake, same average odds, and the win rate you entered.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Expected wins / losses</span>
                    <span className="text-lg font-semibold text-slate-200">
                      {metrics
                        ? `${metrics.expectedWins100Bets.toFixed(0)} / ${metrics.expectedLosses100Bets.toFixed(0)}`
                        : "—"}
                    </span>
                  </div>
                  <div className="border-t border-slate-700 pt-4 flex justify-between items-center">
                    <span className="text-slate-400">Modeled net result</span>
                    <span className={`text-2xl font-bold ${(metrics?.projectedProfit100Bets ?? 0) >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {metrics ? money(metrics.projectedProfit100Bets) : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Modeled ROI on stakes</span>
                    <span className="text-xl font-semibold text-slate-200">
                      {metrics ? `${metrics.projectedRoi100Bets.toFixed(2)}%` : "—"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 border-t border-slate-700 pt-3">
                    Illustration only. It excludes pushes, odds changes, fees,
                    taxes, correlation, and bookmaker limits. Results can differ
                    materially from this model.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card className="border-slate-700 bg-slate-800/50">
              <CardHeader>
                <CardTitle className="text-purple-400">
                  Break-even analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-400">
                  Break-even win probability at the average odds entered
                </p>
                <p className="mt-2 text-3xl font-bold text-purple-400">
                  {metrics
                    ? `${metrics.breakEvenWinRatePercent.toFixed(2)}%`
                    : "—"}
                </p>
                <p className="mt-3 text-xs text-slate-400">
                  This assumes the same price for every bet. For mixed odds,
                  calculate each bet at its actual price for a more accurate
                  record.
                </p>
              </CardContent>
            </Card>
            <Card className="border-slate-700 bg-slate-800/50">
              <CardHeader>
                <CardTitle className="text-cyan-400">ROI formula</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <p>
                  <strong>ROI = net profit or loss ÷ total amount risked × 100.</strong>
                </p>
                <p>
                  Example: $100 net profit on $2,000 risked equals 5% ROI.
                  Starting bankroll is tracked separately and is not the ROI
                  denominator.
                </p>
              </CardContent>
            </Card>
          </div>

          {!metrics && (
            <div
              className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-200"
              role="alert"
            >
              Check your inputs. Bankroll and amount wagered must be
              non-negative, unit size must be greater than zero, odds cannot be
              zero, and estimated win rate must be between 0% and 100%.
            </div>
          )}

          <div className="mt-8 rounded-lg border border-slate-700 bg-slate-800/30 p-5 text-sm text-slate-400">
            These calculations are educational estimates, not guarantees or
            staking advice. ROI can be distorted by missing bets, promotional
            credits, cash-outs, pushes, voids, and inconsistent recordkeeping.
          </div>

          <div className="mt-6 flex flex-wrap gap-4">
            <Link href="/tools/odds-calculator">
              <span className="text-sm text-emerald-400 hover:underline cursor-pointer">
                Odds Calculator →
              </span>
            </Link>
            <Link href="/tools/kelly-calculator">
              <span className="text-sm text-emerald-400 hover:underline cursor-pointer">
                Kelly Calculator →
              </span>
            </Link>
            <Link href="/tools/ev-calculator">
              <span className="text-sm text-emerald-400 hover:underline cursor-pointer">
                EV Calculator →
              </span>
            </Link>
            <Link href="/tools/parlay-calculator">
              <span className="text-sm text-emerald-400 hover:underline cursor-pointer">
                Parlay Calculator →
              </span>
            </Link>
          </div>
          <div className="mt-8 rounded-xl border border-[#39ff14]/15 bg-[#39ff14]/5 p-6 text-center">
            <p className="font-semibold text-foreground mb-1">
              Keep a verifiable record of your process
            </p>
            <p className="text-sm text-muted-foreground mb-4">
              Compare outcomes, odds, and closing-line movement in ChalkPicks.
            </p>
            <Link href="/pricing">
              <Button className="bg-[#39ff14] hover:bg-[#32e012] text-black font-bold px-8">
                View Plans →
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
