import { useState } from "react";
import {
  AlertTriangle,
  RefreshCw,
  Radio,
  ShieldCheck,
  Signal,
  Clock3,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { Paywall } from "@/components/Paywall";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { trpc } from "@/lib/trpc";

const statusStyle: Record<string, string> = {
  actionable: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  watch: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  insufficient_data: "border-slate-500/40 bg-slate-500/10 text-slate-300",
};

export default function SignalFusionLab() {
  const [liveOnly, setLiveOnly] = useState(false);
  const subscription = trpc.subscription.mySubscription.useQuery();
  const hasAccess = Boolean(
    subscription.data?.isActive &&
    ["monthly", "yearly"].includes(subscription.data.tier)
  );
  const board = trpc.signalFusion.getBoard.useQuery(
    {
      liveOnly,
      limit: 50,
      markets: ["player_points", "player_rebounds", "player_assists"],
    },
    { enabled: hasAccess, refetchInterval: 30_000 }
  );

  if (!hasAccess)
    return (
      <Paywall
        tier="monthly"
        title="Signal Fusion Lab"
        description="Unlock the read-only multi-source signal board with a Pro subscription."
      />
    );
  const data = board.data;
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-5 px-4 pb-24 pt-6 sm:px-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
              <Signal className="h-4 w-4" /> Signal Fusion Lab
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">
              Read-only market intelligence
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              A compact view of independent EV, arbitrage, low-hold, and
              live-prop observations. No wagers are placed.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs">
              <input
                type="checkbox"
                checked={liveOnly}
                onChange={e => setLiveOnly(e.target.checked)}
              />{" "}
              Live only
            </label>
            <button
              onClick={() => void board.refetch()}
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 px-3 py-2 text-xs text-cyan-200"
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
          </div>
        </header>

        <div className="grid gap-3 sm:grid-cols-3">
          <PremiumCard>
            <div className="text-xs text-muted-foreground">
              Observed signals
            </div>
            <div className="mt-1 text-2xl font-bold">
              {data?.signals.length ?? "—"}
            </div>
          </PremiumCard>
          <PremiumCard>
            <div className="text-xs text-muted-foreground">Board status</div>
            <div className="mt-1 text-sm font-semibold text-cyan-200">
              {data?.diagnostics.partial
                ? "Partial / degraded"
                : "Multi-source read"}
            </div>
          </PremiumCard>
          <PremiumCard>
            <div className="text-xs text-muted-foreground">Last snapshot</div>
            <div className="mt-1 flex items-center gap-1 text-sm">
              <Clock3 className="h-4 w-4" />{" "}
              {data?.retrievedAt
                ? new Date(data.retrievedAt).toLocaleTimeString()
                : "Waiting"}
            </div>
          </PremiumCard>
        </div>

        {data?.diagnostics.partial && (
          <div
            role="status"
            className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200"
          >
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              Some providers are unavailable. Missing, stale, or unpriced data
              is not treated as actionable.
            </span>
          </div>
        )}
        {board.error && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200"
          >
            Signal providers could not be read. Try again shortly.
          </div>
        )}

        <section
          aria-label="Signal cards"
          className="grid gap-3 lg:grid-cols-2"
        >
          {data?.signals.map(card => (
            <PremiumCard key={card.id} className="overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    {card.sport} · {card.marketType}
                  </div>
                  <h2 className="mt-1 font-semibold">{card.eventName}</h2>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {card.selection ?? "Market observation"}
                    {card.line === null ? "" : ` · line ${card.line}`} ·{" "}
                    {card.books.join(", ") || "source unavailable"}
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2 py-1 text-[10px] font-semibold uppercase ${statusStyle[card.overallStatus]}`}
                >
                  {card.overallStatus.replace("_", " ")}
                </span>
              </div>
              <div className="mt-4 space-y-2">
                {card.signals.map(signal => (
                  <div
                    key={`${card.id}:${signal.kind}`}
                    className="rounded-md bg-muted/30 p-2 text-xs"
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-medium">
                        {signal.kind.replaceAll("_", " ")}
                      </span>
                      <span
                        className={
                          signal.status === "positive"
                            ? "text-emerald-300"
                            : "text-amber-300"
                        }
                      >
                        {signal.value === null
                          ? "Unavailable"
                          : `${signal.value.toFixed(2)}%`}{" "}
                        · {signal.status}
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      {signal.reason}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Source: {signal.source} ·{" "}
                      {signal.observedAt
                        ? new Date(signal.observedAt).toLocaleString()
                        : "No timestamp"}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 text-[10px] text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5" />{" "}
                {card.provenance.join(" · ")} · Simulated / not placed
              </div>
            </PremiumCard>
          ))}
        </section>
        {!board.isLoading && data?.signals.length === 0 && (
          <PremiumCard>
            <div className="py-8 text-center text-sm text-muted-foreground">
              No compatible fresh observations are available for this snapshot.
            </div>
          </PremiumCard>
        )}
        <p className="text-center text-xs text-muted-foreground">
          Signals are model-generated observations from current data. They are
          not guarantees, financial advice, or live execution.
        </p>
      </main>
    </div>
  );
}
