import { getDb } from "./db";
import { picks } from "../drizzle/schema";
import { and, gte, lte } from "drizzle-orm";
import {
  sendDailyPicksToAllUsers,
  sendDailyDigestToAllUsers,
} from "./notificationService";
import {
  resolveGameResults,
  syncGameScores,
} from "./services/gameResultsResolver";
import { fetchOdds, type OddsEvent } from "./services/dataService";
import { runClosingLineJob } from "./services/closingLineJob";

type PickType = "moneyline" | "spread" | "over_under" | "player_prop";
type SlateMatchup = {
  sportKey: string;
  homeTeam: string;
  awayTeam: string;
  pickType: PickType;
};
type SlateEntry = { matchup: SlateMatchup; event?: OddsEvent };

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
  return odds < 0
    ? Math.abs(odds) / (Math.abs(odds) + 100)
    : 100 / (odds + 100);
}

function marketOptionsFromEvent(
  event: OddsEvent,
  pickType: PickType
): MarketOption[] {
  const marketKey =
    pickType === "moneyline"
      ? "h2h"
      : pickType === "spread"
        ? "spreads"
        : "totals";
  for (const bookmaker of event.bookmakers ?? []) {
    const market = bookmaker.markets?.find(
      (candidate: any) => candidate.key === marketKey
    );
    const outcomes = market?.outcomes ?? [];
    if (outcomes.length !== 2) continue;
    const firstPrice = Number(outcomes[0].price);
    const secondPrice = Number(outcomes[1].price);
    if (
      !Number.isFinite(firstPrice) ||
      !Number.isFinite(secondPrice) ||
      firstPrice === 0 ||
      secondPrice === 0
    )
      continue;
    const firstPoint =
      outcomes[0].point === null || outcomes[0].point === undefined
        ? null
        : Number(outcomes[0].point);
    const secondPoint =
      outcomes[1].point === null || outcomes[1].point === undefined
        ? null
        : Number(outcomes[1].point);
    if (
      marketKey === "spreads" &&
      (firstPoint === null ||
        secondPoint === null ||
        Math.abs(firstPoint) !== Math.abs(secondPoint))
    )
      continue;
    if (
      marketKey === "totals" &&
      (firstPoint === null ||
        secondPoint === null ||
        firstPoint !== secondPoint)
    )
      continue;
    const firstImplied = americanImpliedProbability(firstPrice);
    const secondImplied = americanImpliedProbability(secondPrice);
    const totalImplied = firstImplied + secondImplied;
    if (!Number.isFinite(totalImplied) || totalImplied <= 0) continue;
    return outcomes.map((outcome: any, index: number) => ({
      bookmaker: String(bookmaker.title ?? bookmaker.key ?? "Unknown provider"),
      selection: String(outcome.name),
      point:
        outcome.point === null || outcome.point === undefined
          ? null
          : Number(outcome.point),
      price: Number(outcome.price),
      noVigProbability:
        (index === 0 ? firstImplied : secondImplied) / totalImplied,
    }));
  }
  return [];
}

async function generatePickForMatchup(
  matchup: SlateMatchup,
  date: string,
  event?: OddsEvent
) {
  try {
    if (!event?.bookmakers?.length || !event.commenceTime) return null;
    const marketOptions = marketOptionsFromEvent(event, matchup.pickType);
    if (marketOptions.length !== 2) return null;
    // A no-vig market probability is descriptive, not an independent model.
    // Until a deterministic game model is supplied, publishing a pick here
    // would turn an LLM guess into a quantitative claim. PASS instead.
    const snapshotAt = new Date().toISOString();
    console.warn(
      `[Scheduler] PASS ${matchup.sportKey.toUpperCase()} ${matchup.awayTeam} @ ${matchup.homeTeam}: independent deterministic probability unavailable; market-only options are not executable picks (${snapshotAt}).`
    );
    void date;
    return null;
  } catch (err) {
    console.error(
      `[Scheduler] Failed to generate pick for ${matchup.homeTeam} vs ${matchup.awayTeam}:`,
      err
    );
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

  let slate: SlateEntry[];
  if (hasOddsKey) {
    slate = await buildDailySlate();
    if (slate.length === 0) {
      console.warn(
        "[Scheduler] No real games with live odds in the next 36h — skipping."
      );
      return;
    }
  } else {
    console.warn(
      "[Scheduler] Odds API key missing; mock fallback picks are disabled. No picks generated."
    );
    return;
  }

  const generated = 0;
  for (const { matchup, event } of slate) {
    await generatePickForMatchup(matchup, today, event);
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

export async function runGameResultsJob() {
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
  let closingLineJobRunning = false;
  setInterval(
    async () => {
      if (closingLineJobRunning) return;
      closingLineJobRunning = true;
      try {
        await runClosingLineJob();
      } catch (err) {
        console.warn("[Scheduler] Closing-line capture failed:", err);
      } finally {
        closingLineJobRunning = false;
      }
    },
    10 * 60 * 1000
  );
  scheduleDaily(13, sendDailyDigestToAllUsers, "Daily Digest Emails");
  console.warn("[Scheduler] All scheduled jobs started");
}
