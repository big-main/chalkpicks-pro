import { getDb } from "./db";
import { picks } from "../drizzle/schema";
import { invokeLLM } from "./_core/llm";
import { and, eq, gte, lte } from "drizzle-orm";
import {
  sendDailyPicksToAllUsers,
  sendDailyDigestToAllUsers,
} from "./notificationService";
import {
  resolveGameResults,
  syncGameScores,
} from "./services/gameResultsResolver";
import { fetchOdds, type OddsEvent } from "./services/dataService";
import { sendHighConfidencePickAlert } from "./services/pushNotifications";
import { commitPickRowToLedger, extractInsertId } from "./_core/pick-ledger";
import { buildPickDedupeKey } from "./_core/pick-dedupe";
import { runClosingLineJob } from "./services/closingLineJob";

type PickType = "moneyline" | "spread" | "over_under" | "player_prop";
type SlateMatchup = {
  sportKey: string;
  homeTeam: string;
  awayTeam: string;
  pickType: PickType;
};
type SlateEntry = { matchup: SlateMatchup; event?: OddsEvent };

const DEV_FALLBACK_MATCHUPS: SlateMatchup[] = [
  {
    sportKey: "nfl",
    homeTeam: "Kansas City Chiefs",
    awayTeam: "Las Vegas Raiders",
    pickType: "spread",
  },
  {
    sportKey: "nba",
    homeTeam: "Boston Celtics",
    awayTeam: "Golden State Warriors",
    pickType: "over_under",
  },
  {
    sportKey: "mlb",
    homeTeam: "Los Angeles Dodgers",
    awayTeam: "San Francisco Giants",
    pickType: "moneyline",
  },
];

const SLATE_SPORTS = [
  "nfl",
  "nba",
  "mlb",
  "nhl",
  "ncaaf",
  "ncaab",
  "mma",
  "soccer",
];
const SLATE_MAX_PICKS = 6;
const SLATE_WINDOW_HOURS = 36;
const MOCK_EVENT_ID = /^[a-z]+_\d+_\d{10,}$/;

async function buildDailySlate(): Promise<SlateEntry[]> {
  const now = Date.now();
  const horizon = now + SLATE_WINDOW_HOURS * 60 * 60 * 1000;
  const candidates: { sportKey: string; event: OddsEvent; commence: number }[] =
    [];
  for (const sportKey of SLATE_SPORTS) {
    try {
      const events = await fetchOdds(sportKey);
      for (const event of events) {
        if (!event?.homeTeam || !event?.awayTeam) continue;
        if (!event.bookmakers?.length) continue;
        if (MOCK_EVENT_ID.test(String(event.id ?? ""))) continue;
        const commence = Date.parse(event.commenceTime ?? "");
        if (!Number.isFinite(commence) || commence < now || commence > horizon)
          continue;
        candidates.push({ sportKey, event, commence });
      }
    } catch (err) {
      console.warn(
        `[Scheduler] Slate fetch failed for ${sportKey}:`,
        (err as Error).message
      );
    }
  }
  candidates.sort((a, b) => a.commence - b.commence);
  const perSportCount = new Map<string, number>();
  const seen = new Set<string>();
  const slate: SlateEntry[] = [];
  const pickTypeRotation: PickType[] = ["spread", "moneyline", "over_under"];
  for (const c of candidates) {
    if (slate.length >= SLATE_MAX_PICKS) break;
    const gameKey = `${c.event.homeTeam}|${c.event.awayTeam}`;
    if (seen.has(gameKey)) continue;
    const sportCount = perSportCount.get(c.sportKey) ?? 0;
    if (sportCount >= 2) continue;
    seen.add(gameKey);
    perSportCount.set(c.sportKey, sportCount + 1);
    slate.push({
      matchup: {
        sportKey: c.sportKey,
        homeTeam: c.event.homeTeam,
        awayTeam: c.event.awayTeam,
        pickType: pickTypeRotation[slate.length % pickTypeRotation.length],
      },
      event: c.event,
    });
  }
  return slate;
}

type MarketOption = {
  bookmaker: string;
  selection: string;
  point: number | null;
  price: number;
  noVigProbability: number;
};

function americanImpliedProbability(odds: number): number {
  return odds < 0 ? Math.abs(odds) / (Math.abs(odds) + 100) : 100 / (odds + 100);
}

function marketOptionsFromEvent(event: OddsEvent, pickType: PickType): MarketOption[] {
  const marketKey = pickType === "moneyline" ? "h2h" : pickType === "spread" ? "spreads" : "totals";
  for (const bookmaker of event.bookmakers ?? []) {
    const market = bookmaker.markets?.find((candidate: any) => candidate.key === marketKey);
    const outcomes = market?.outcomes ?? [];
    if (outcomes.length !== 2) continue;
    const firstPrice = Number(outcomes[0].price);
    const secondPrice = Number(outcomes[1].price);
    if (!Number.isFinite(firstPrice) || !Number.isFinite(secondPrice) || firstPrice === 0 || secondPrice === 0) continue;
    const firstPoint = outcomes[0].point == null ? null : Number(outcomes[0].point);
    const secondPoint = outcomes[1].point == null ? null : Number(outcomes[1].point);
    if (marketKey === "spreads" && (firstPoint == null || secondPoint == null || Math.abs(firstPoint) !== Math.abs(secondPoint))) continue;
    if (marketKey === "totals" && (firstPoint == null || secondPoint == null || firstPoint !== secondPoint)) continue;
    const firstImplied = americanImpliedProbability(firstPrice);
    const secondImplied = americanImpliedProbability(secondPrice);
    const totalImplied = firstImplied + secondImplied;
    if (!Number.isFinite(totalImplied) || totalImplied <= 0) continue;
    return outcomes.map((outcome: any, index: number) => ({
      bookmaker: String(bookmaker.title ?? bookmaker.key ?? "Unknown provider"),
      selection: String(outcome.name),
      point: outcome.point == null ? null : Number(outcome.point),
      price: Number(outcome.price),
      noVigProbability: (index === 0 ? firstImplied : secondImplied) / totalImplied,
    }));
  }
  return [];
}

async function generatePickForMatchup(matchup: SlateMatchup, date: string, event?: OddsEvent) {
  try {
    if (!event?.bookmakers?.length || !event.commenceTime) return null;
    const marketOptions = marketOptionsFromEvent(event, matchup.pickType);
    if (marketOptions.length !== 2) return null;
    const snapshotAt = new Date().toISOString();
    const prompt = `Analyze this event using only the exact market options supplied below. Do not invent odds, lines, injuries, statistics, or sources.

Sport: ${matchup.sportKey.toUpperCase()}
Home team: ${matchup.homeTeam}
Away team: ${matchup.awayTeam}
Market type: ${matchup.pickType}
Event start (UTC): ${new Date(event.commenceTime).toISOString()}
Snapshot retrieved (UTC): ${snapshotAt}
Available market options (selection, point, American price, no-vig probability, source):
${JSON.stringify(marketOptions)}

Choose exactly one supplied option only if your estimated probability is greater than its no-vig market probability. Return the exact selection and exact point from the chosen option. Return modelProbability as a decimal between 0 and 1. Do not return odds or edge; the application calculates these from the supplied market data. If no option has a defensible edge, return the first option with modelProbability equal to its no-vig probability so the application rejects it.

Return JSON: selection, point, modelProbability, aiAnalysis, keyFactors. Do not add unsupported facts.`;
    const response = await invokeLLM({
      messages: [
        { role: "system", content: "You are a sports-market analysis assistant. Use only the supplied market options, state uncertainty, and return valid JSON only." },
        { role: "user", content: prompt },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "market_pick_analysis",
          strict: true,
          schema: {
            type: "object",
            properties: {
              selection: { type: "string" },
              point: { type: ["number", "null"] },
              modelProbability: { type: "number" },
              aiAnalysis: { type: "string" },
              keyFactors: { type: "array", items: { type: "string" } },
            },
            required: ["selection", "point", "modelProbability", "aiAnalysis", "keyFactors"],
            additionalProperties: false,
          },
        },
      },
    });
    const rawContent = response.choices?.[0]?.message?.content;
    const content = typeof rawContent === "string" ? rawContent : "";
    if (!content) return null;
    const parsed = JSON.parse(content) as { selection: string; point: number | null; modelProbability: number; aiAnalysis: string; keyFactors: string[] };
    const chosen = marketOptions.find(option =>
      option.selection.toLowerCase() === String(parsed.selection).toLowerCase() &&
      (option.point == null ? parsed.point == null : Number(parsed.point) === option.point)
    );
    const modelProbability = Number(parsed.modelProbability);
    if (!chosen || !Number.isFinite(modelProbability) || modelProbability <= 0 || modelProbability >= 1) return null;
    const probabilityEdge = modelProbability - chosen.noVigProbability;
    const profitPerUnit = chosen.price > 0 ? chosen.price / 100 : 100 / Math.abs(chosen.price);
    const edgeScore = Math.round((modelProbability * profitPerUnit - (1 - modelProbability)) * 10000) / 100;
    if (probabilityEdge <= 0 || edgeScore <= 0) return null;
    const confidenceScore = Math.round(modelProbability * 100);
    const pointLabel = chosen.point == null ? "" : matchup.pickType === "spread" ? ` ${chosen.point > 0 ? "+" : ""}${chosen.point}` : ` ${chosen.point}`;
    const recommendation = `${chosen.selection}${pointLabel}`;
    return {
      ...matchup,
      pickDate: new Date(event.commenceTime).toISOString().slice(0, 10) || date,
      recommendation,
      odds: chosen.price,
      confidenceScore,
      edgeScore: String(edgeScore),
      aiAnalysis: parsed.aiAnalysis,
      keyFactors: [...(parsed.keyFactors ?? []), `Market source: ${chosen.bookmaker}`, `Market snapshot retrieved: ${snapshotAt}`, `No-vig probability: ${(chosen.noVigProbability * 100).toFixed(2)}%`],
      tier: confidenceScore >= 80 ? "premium" as const : "free" as const,
      result: "pending" as const,
      isFeatured: confidenceScore >= 85,
      isActive: true,
      commenceTime: event.commenceTime,
      marketSource: chosen.bookmaker,
      marketSnapshotAt: snapshotAt,
    };
  } catch (err) {
    console.error(`[Scheduler] Failed to generate pick for ${matchup.homeTeam} vs ${matchup.awayTeam}:`, err);
    return null;
  }
}

export async function runDailyPicksJob() {
  const db = await getDb();
  if (!db) {
    console.warn(
      "[Scheduler] No database available, skipping daily picks generation"
    );
    return;
  }

  const today = new Date().toISOString().split("T")[0];
  console.warn(`[Scheduler] Generating daily picks for ${today}...`);

  const existingPicks = await db
    .select()
    .from(picks)
    .where(and(gte(picks.pickDate, today), lte(picks.pickDate, today)));
  if (existingPicks.length >= 3) {
    console.warn(
      `[Scheduler] Picks already exist for ${today} (${existingPicks.length} picks), skipping`
    );
    return;
  }

  const hasOddsKey = Boolean(
    process.env.ODDS_API_IO_KEY || process.env.ODDS_API_KEY
  );
  const isProd = process.env.NODE_ENV === "production";

  let slate: SlateEntry[];
  if (hasOddsKey) {
    slate = await buildDailySlate();
    if (slate.length === 0) {
      console.warn(
        "[Scheduler] No real games with live odds in the next 36h — skipping."
      );
      return;
    }
  } else if (isProd) {
    // HARD STOP: never invent matchups in production
    console.error(
      "[Scheduler] REFUSING pick generation: ODDS_API_KEY missing in production. No fabricated picks."
    );
    return;
  } else {
    console.warn(
      "[Scheduler] Odds API key missing — DEV fallback matchups only (non-production)."
    );
    slate = DEV_FALLBACK_MATCHUPS.map(matchup => ({ matchup }));
  }

  let generated = 0;
  for (const { matchup, event } of slate) {
    const pick = await generatePickForMatchup(matchup, today, event);
    if (pick) {
      try {
        const inserted = await db.insert(picks).values({
          sportKey: pick.sportKey,
          pickDate: pick.pickDate,
          pickType: pick.pickType,
          homeTeam: pick.homeTeam,
          awayTeam: pick.awayTeam,
          recommendation: pick.recommendation,
          dedupeKey: buildPickDedupeKey(pick),
          odds: pick.odds,
          confidenceScore: pick.confidenceScore,
          edgeScore: pick.edgeScore,
          aiAnalysis: pick.aiAnalysis,
          keyFactors: pick.keyFactors,
          tier: pick.tier,
          result: pick.result,
          isFeatured: pick.isFeatured,
          isActive: pick.isActive,
        });
        const pickId = extractInsertId(inserted);
        generated++;
        console.warn(
          `[Scheduler] Generated pick: ${pick.recommendation} (${pick.confidenceScore}% confidence)`
        );

        if (pickId) {
          void commitPickRowToLedger({
            id: pickId,
            sportKey: pick.sportKey,
            homeTeam: pick.homeTeam,
            awayTeam: pick.awayTeam,
            recommendation: pick.recommendation,
            pickType: pick.pickType,
            odds: pick.odds,
            confidenceScore: pick.confidenceScore,
            edgeScore: pick.edgeScore,
            marketSource: pick.marketSource,
            marketSnapshotAt: pick.marketSnapshotAt,
            pickDate: (pick as any).commenceTime
              ? new Date((pick as any).commenceTime).toISOString().slice(0, 10)
              : pick.pickDate,
            gameStartAt: (pick as any).commenceTime
              ? new Date((pick as any).commenceTime).toISOString()
              : null,
            tier: pick.tier,
          }).then(ledgerLock => {
            if (!ledgerLock) {
              return db.update(picks).set({ isActive: false }).where(eq(picks.id, pickId));
            }
            return undefined;
          }).catch(e => {
            console.warn("[Scheduler] ledger lock failed; deactivating unverified pick:", e);
            return db.update(picks).set({ isActive: false }).where(eq(picks.id, pickId))
              .catch(disableError => console.warn("[Scheduler] failed to deactivate unverified pick:", disableError));
          });
        }

        const edgeNum = parseFloat(pick.edgeScore);
        if (pick.confidenceScore >= 85 || edgeNum >= 5) {
          sendHighConfidencePickAlert({
            id: pickId ?? 0,
            recommendation: pick.recommendation,
            sportKey: pick.sportKey,
            confidenceScore: pick.confidenceScore,
            edgeScore: pick.edgeScore,
            homeTeam: pick.homeTeam,
            awayTeam: pick.awayTeam,
          }).catch(err => console.error("[Scheduler] Push alert failed:", err));
        }
      } catch (err) {
        console.error(`[Scheduler] Failed to insert pick:`, err);
      }
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  console.warn(
    `[Scheduler] Daily picks job complete: ${generated}/${slate.length} picks generated`
  );
  if (generated > 0) {
    try {
      await sendDailyPicksToAllUsers();
    } catch (err) {
      console.error(
        "[Scheduler] Failed to send daily picks notifications:",
        err
      );
    }
  }
}

function scheduleDaily(
  hourUTC: number,
  fn: () => Promise<void>,
  label: string
) {
  let lastRun: string | null = null;
  setInterval(() => {
    const now = new Date();
    const dateKey = now.toISOString().split("T")[0];
    if (
      now.getUTCHours() === hourUTC &&
      now.getUTCMinutes() === 0 &&
      lastRun !== dateKey
    ) {
      lastRun = dateKey;
      fn().catch(err => console.error(`[Scheduler] ${label} failed:`, err));
    }
  }, 60 * 1000);
  console.warn(`[Scheduler] ${label} scheduled at ${hourUTC}:00 UTC daily`);
}

async function runGameResultsJob() {
  console.warn("[Scheduler] Running game results resolution...");
  await syncGameScores();
  const results = await resolveGameResults();
  console.warn(
    `[Scheduler] Game results: ${results.resolved} resolved (${results.wins}W/${results.losses}L/${results.pushes}P)`
  );
  try {
    await runClosingLineJob();
  } catch (err) {
    console.warn("[Scheduler] Closing line job failed:", err);
  }
}

export function startScheduler() {
  setTimeout(() => {
    runDailyPicksJob().catch(console.error);
  }, 5000);
  setTimeout(() => {
    runGameResultsJob().catch(console.error);
  }, 10000);
  setTimeout(() => {
    runClosingLineJob().catch(console.error);
  }, 20000);
  scheduleDaily(6, runDailyPicksJob, "Daily Picks Generation");
  scheduleDaily(8, runGameResultsJob, "Game Results Resolution (Morning)");
  scheduleDaily(20, runGameResultsJob, "Game Results Resolution (Evening)");
  scheduleDaily(
    9,
    async () => {
      await runClosingLineJob();
    },
    "Closing Line Capture"
  );
  scheduleDaily(
    21,
    async () => {
      await runClosingLineJob();
    },
    "Closing Line Capture (Evening)"
  );
  scheduleDaily(13, sendDailyDigestToAllUsers, "Daily Digest Emails");
  console.warn("[Scheduler] All scheduled jobs started");
}
