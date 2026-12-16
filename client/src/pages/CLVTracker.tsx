import Navbar from "@/components/Navbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp, TrendingDown, Target } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { FeatureGate } from "@/components/FeatureGate";

function CLVTrackerContent() {
  const queryOptions = { staleTime: 30_000, refetchInterval: 120_000 };
  const { data: stats, isLoading: statsLoading } =
    trpc.clv.getClvStats.useQuery(undefined, queryOptions);
  const { data: byBetType, isLoading: byTypeLoading } =
    trpc.clv.getClvByBetType.useQuery(undefined, queryOptions);
  const { data: bestBets } =
    trpc.clv.getBestClvBets.useQuery(undefined, queryOptions);
  const { data: worstBets } =
    trpc.clv.getWorstClvBets.useQuery(undefined, queryOptions);
  const { data: insights } =
    trpc.clv.getClvInsights.useQuery(undefined, queryOptions);

  if (statsLoading) {
    return (
      <div className="container py-12 text-center text-muted-foreground">
        Loading CLV data…
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="container py-12">
        <Card className="border-border bg-card">
          <CardContent className="py-12 text-center">
            <Target className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <p className="font-semibold text-foreground">
              No bet data available yet
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Start tracking entries and closing prices to build a meaningful
              CLV sample.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalBets = Number(stats.totalBets ?? 0);
  const betsWithCLV = Number(stats.betsWithCLV ?? 0);
  const clvCoverage = totalBets > 0 ? (betsWithCLV / totalBets) * 100 : 0;
  const clvChartData = [
    { name: "Positive CLV", value: Number(stats.positiveCLVBets ?? 0) },
    { name: "Negative CLV", value: Number(stats.negativeCLVBets ?? 0) },
    { name: "No CLV Data", value: Math.max(0, totalBets - betsWithCLV) },
  ];
  const winRateData = [
    { name: "Overall", rate: Number(stats.winRateOverall ?? 0) },
    {
      name: "Positive CLV",
      rate: Number(stats.winRateWithPositiveCLV ?? 0),
    },
    {
      name: "Negative CLV",
      rate: Number(stats.winRateWithNegativeCLV ?? 0),
    },
    {
      name: "Sharp Money",
      rate: Number(stats.winRateWithSharpMoney ?? 0),
    },
  ];

  return (
    <div className="container py-10 pb-16">
      <div className="mb-8">
        <h1 className="font-display text-4xl tracking-tight text-foreground mb-2">
          CLV Tracker
        </h1>
        <p className="text-muted-foreground">
          Measure whether your entry prices beat the closing market—and inspect
          the sample behind the result.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Bets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {totalBets}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {betsWithCLV} with CLV data ({clvCoverage.toFixed(0)}%)
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Positive CLV
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-400">
              {Number(stats.positiveCLVBets ?? 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {totalBets > 0
                ? ((Number(stats.positiveCLVBets ?? 0) / totalBets) * 100).toFixed(0)
                : "0"}% of bets
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Win Rate (Positive CLV)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-sky-400">
              {Number(stats.winRateWithPositiveCLV ?? 0).toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Historical win rate for bets with positive CLV
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              ROI (Positive CLV)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-purple-400">
              {Number(stats.profitWithPositiveCLV ?? 0).toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Return on positive-CLV bets
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="distribution" className="mb-8">
        <TabsList className="bg-secondary border border-border">
          <TabsTrigger value="distribution">Distribution</TabsTrigger>
          <TabsTrigger value="winrate">Win Rate</TabsTrigger>
          <TabsTrigger value="bytype">By Bet Type</TabsTrigger>
        </TabsList>

        <TabsContent value="distribution">
          <Card className="bg-card border-border p-6">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={clvChartData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border))"
                />
                <XAxis dataKey="name" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1f2937",
                    border: "1px solid #374151",
                  }}
                />
                <Bar dataKey="value" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </TabsContent>

        <TabsContent value="winrate">
          <Card className="bg-card border-border p-6">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={winRateData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border))"
                />
                <XAxis dataKey="name" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1f2937",
                    border: "1px solid #374151",
                  }}
                  formatter={(value: number) => `${value.toFixed(1)}%`}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="rate"
                  stroke="#10b981"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </TabsContent>

        <TabsContent value="bytype">
          <Card className="bg-card border-border p-6">
            {byTypeLoading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Loading bet-type breakdown…
              </p>
            ) : byBetType?.length ? (
              <div className="space-y-4">
                {byBetType.map(type => (
                  <div
                    key={type.betType}
                    className="p-4 bg-secondary rounded border border-border"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-foreground capitalize">
                        {type.betType}
                      </h3>
                      <span className="text-sm text-muted-foreground">
                        {type.count} bets
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Avg CLV</p>
                        <p
                          className={
                            type.averageCLV >= 0
                              ? "text-emerald-400 font-semibold"
                              : "text-red-400 font-semibold"
                          }
                        >
                          {Number(type.averageCLV).toFixed(2)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Win Rate</p>
                        <p className="text-sky-400 font-semibold">
                          {Number(type.winRate).toFixed(1)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">ROI</p>
                        <p
                          className={
                            type.totalProfit >= 0
                              ? "text-purple-400 font-semibold"
                              : "text-red-400 font-semibold"
                          }
                        >
                          {Number(type.totalProfit).toFixed(1)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No bet-type CLV records are available yet.
              </p>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-400">
              <TrendingUp className="w-5 h-5" />
              Best CLV Bets
            </CardTitle>
          </CardHeader>
          <CardContent>
            {bestBets?.length ? (
              <div className="space-y-3">
                {bestBets.map((bet, index) => (
                  <div
                    key={index}
                    className="p-3 bg-secondary rounded border border-emerald-500/20"
                  >
                    <p className="text-sm text-foreground font-semibold">
                      {bet.description}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Stake: ${Number(bet.stake).toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No positive-CLV entries yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-400">
              <TrendingDown className="w-5 h-5" />
              Worst CLV Bets
            </CardTitle>
          </CardHeader>
          <CardContent>
            {worstBets?.length ? (
              <div className="space-y-3">
                {worstBets.map((bet, index) => (
                  <div
                    key={index}
                    className="p-3 bg-secondary rounded border border-red-500/20"
                  >
                    <p className="text-sm text-foreground font-semibold">
                      {bet.description}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Stake: ${Number(bet.stake).toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No negative-CLV entries yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {insights && (
        <Card className="bg-card border-border mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sky-400">
              <Target className="w-5 h-5" />
              Key Insights
            </CardTitle>
          </CardHeader>
          <CardContent>
            {Array.isArray(insights) ? (
              <ul className="space-y-2">
                {insights.map((insight: any, index: number) => (
                  <li key={index} className="text-muted-foreground text-sm">
                    <strong>{insight.title}:</strong> {insight.message}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground leading-relaxed">
                {insights}
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function CLVTracker() {
  return (
    <FeatureGate feature="clvTracker">
      <div className="min-h-screen bg-background text-foreground">
        <Navbar />
        <main className="page-top">
          <CLVTrackerContent />
        </main>
      </div>
    </FeatureGate>
  );
}
