import { games as organizerGames } from "../../drizzle/schema";
import { getTableColumns } from "drizzle-orm";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { sendEVAlert } from "../pushSender";
import { z } from "zod/v4";
import { getDb } from "../db";
import { picks } from "../../drizzle/schema";
import { eq, desc, and, gte, lte, or, sql } from "drizzle-orm";
import { invokeLLM } from "../_core/llm";
import { afterPickCreated } from "../_core/after-pick-created";
import { buildPickDedupeKey } from "../_core/pick-dedupe";
import { TRPCError } from "@trpc/server";

const SPORTS_LIST = [
  { key: "nfl", name: "NFL", icon: "🏈" },
  { key: "nba", name: "NBA", icon: "🏀" },
  { key: "mlb", name: "MLB", icon: "⚾" },
  { key: "nhl", name: "NHL", icon: "🏒" },
  { key: "ncaaf", name: "NCAAF", icon: "🏈" },
  { key: "ncaab", name: "NCAAB", icon: "🏀" },
  { key: "soccer", name: "Soccer", icon: "⚽" },
  { key: "tennis", name: "Tennis", icon: "🎾" },
  { key: "mma", name: "MMA/UFC", icon: "🥊" },
];

export const picksRouter = router({
  list: publicProcedure
    .input(
      z.object({
        sportKey: z.string().optional(),
        tier: z.enum(["free", "premium", "all"]).optional().default("all"),
        date: z.string().optional(),
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
        page: z.number().optional().default(1),
        limit: z.number().optional().default(20),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb();
      const offset = (input.page - 1) * input.limit;

      if (!db) {
        // Never publish seeded/demo matchups as live recommendations.
        return {
          picks: [],
          total: 0,
          sports: SPORTS_LIST,
          message:
            "Live picks are temporarily unavailable while the picks database reconnects.",
        };
      }

      const conditions = [eq(picks.isActive, true)];
      if (input.sportKey) conditions.push(eq(picks.sportKey, input.sportKey));
      if (input.tier !== "all") conditions.push(eq(picks.tier, input.tier));
      if (input.dateFrom) {
        conditions.push(gte(picks.pickDate, input.dateFrom));
      } else {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        conditions.push(
          gte(picks.pickDate, sevenDaysAgo.toISOString().split("T")[0])
        );
      }
      if (input.dateTo) conditions.push(lte(picks.pickDate, input.dateTo));

      const [pickList, countResult] = await Promise.all([
        db
          .select({
            ...getTableColumns(picks),
            gameTime: organizerGames.gameTime,
          })
          .from(picks)
          .leftJoin(organizerGames, eq(picks.gameId, organizerGames.id))
          .where(and(...conditions))
          .orderBy(
            desc(picks.isFeatured),
            desc(picks.edgeScore),
            desc(picks.confidenceScore)
          )
          .limit(input.limit)
          .offset(offset),
        db
          .select({ count: sql<number>`count(*)` })
          .from(picks)
          .where(and(...conditions)),
      ]);

      return {
        picks: pickList,
        total: countResult[0]?.count ?? 0,
        sports: SPORTS_LIST,
      };
    }),

  preview: publicProcedure.query(async () => {
    const today = new Date().toISOString().split("T")[0];
    const db = await getDb();
    if (!db) return { pick: null };

    const [pick] = await db
      .select({
        sportKey: picks.sportKey,
        pickType: picks.pickType,
        homeTeam: picks.homeTeam,
        awayTeam: picks.awayTeam,
        recommendation: picks.recommendation,
        confidenceScore: picks.confidenceScore,
        edgeScore: picks.edgeScore,
      })
      .from(picks)
      .where(and(eq(picks.isActive, true), eq(picks.pickDate, today)))
      .orderBy(
        desc(picks.isFeatured),
        desc(picks.edgeScore),
        desc(picks.confidenceScore)
      )
      .limit(1);

    return { pick: pick ?? null };
  }),

  byId: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message:
            "Pick records are temporarily unavailable because the database is disconnected.",
        });
      }
      const result = await db
        .select()
        .from(picks)
        .where(eq(picks.id, input.id))
        .limit(1);
      if (!result[0]) throw new TRPCError({ code: "NOT_FOUND" });
      return result[0];
    }),

  generateAI: protectedProcedure
    .input(
      z.object({
        sportKey: z.string(),
        matchup: z.string(),
        context: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Market data is unavailable." });
      const teams = input.matchup.split(/\\s+vs\\.?\\s+/i).map(team => team.trim()).filter(Boolean);
      if (teams.length !== 2) throw new TRPCError({ code: "BAD_REQUEST", message: "Enter a matchup as Team A vs Team B." });
      const now = new Date();
      const matchingGames = await db.select().from(organizerGames).where(and(
        eq(organizerGames.sportKey, input.sportKey),
        gte(organizerGames.gameTime, now),
        or(
          and(eq(organizerGames.homeTeamName, teams[0]), eq(organizerGames.awayTeamName, teams[1])),
          and(eq(organizerGames.homeTeamName, teams[1]), eq(organizerGames.awayTeamName, teams[0]))
        )
      )).limit(10);
      const game = matchingGames.sort((left, right) => new Date(left.gameTime).getTime() - new Date(right.gameTime).getTime())
        .find(candidate => candidate.homeMoneyline != null && candidate.awayMoneyline != null);
      if (!game) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "No upcoming matchup with a complete moneyline snapshot was found. No pick was published." });
      const gameStartAt = new Date(game.gameTime);
      const dataUpdatedAt = new Date(game.updatedAt);
      if (Number.isNaN(gameStartAt.getTime()) || gameStartAt.getTime() <= Date.now()) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The event has already started or has an invalid start time." });
      }
      if (Number.isNaN(dataUpdatedAt.getTime()) || Date.now() - dataUpdatedAt.getTime() > 30 * 60 * 1000) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The available market snapshot is older than 30 minutes. Refresh data before generating a pick." });
      }
      const homeOdds = Number(game.homeMoneyline);
      const awayOdds = Number(game.awayMoneyline);
      if (!Number.isFinite(homeOdds) || !Number.isFinite(awayOdds) || homeOdds === 0 || awayOdds === 0) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The current moneyline snapshot is incomplete or invalid." });
      }
      const impliedProbability = (americanOdds: number) => americanOdds < 0
        ? Math.abs(americanOdds) / (Math.abs(americanOdds) + 100)
        : 100 / (americanOdds + 100);
      const homeRawImplied = impliedProbability(homeOdds);
      const awayRawImplied = impliedProbability(awayOdds);
      const noVigHome = homeRawImplied / (homeRawImplied + awayRawImplied);
      const noVigAway = awayRawImplied / (homeRawImplied + awayRawImplied);
      const sport = SPORTS_LIST.find(item => item.key === input.sportKey);
      const prompt = `Analyze only the current, supplied moneyline market. Do not invent or alter prices, event details, injuries, or statistics.

Sport: ${sport?.name ?? input.sportKey}
Matchup: ${game.awayTeamName} vs ${game.homeTeamName}
Event start (UTC): ${gameStartAt.toISOString()}
Market snapshot updated (UTC): ${dataUpdatedAt.toISOString()}
Home moneyline: ${homeOdds}
Away moneyline: ${awayOdds}
Home no-vig market probability: ${(noVigHome * 100).toFixed(2)}%
Away no-vig market probability: ${(noVigAway * 100).toFixed(2)}%
Additional context supplied by the user: ${input.context ?? "None"}

Choose exactly one side only if you can explain a plausible probability difference. Return the exact team name followed by 'Moneyline' as recommendation. Return modelProbability as a decimal from 0 to 1. This is an estimate, not a guarantee. Do not return odds or an edge score; the application calculates both from the supplied market snapshot.

Return JSON with: recommendation, modelProbability, aiAnalysis, keyFactors. keyFactors must not introduce unsupported facts.`;
      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are a sports-market analysis assistant. Use only the supplied market data and clearly label uncertainty. Return valid JSON only." },
          { role: "user", content: prompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "pick_analysis",
            strict: true,
            schema: {
              type: "object",
              properties: {
                recommendation: { type: "string" },
                modelProbability: { type: "number" },
                aiAnalysis: { type: "string" },
                keyFactors: { type: "array", items: { type: "string" } },
              },
              required: ["recommendation", "modelProbability", "aiAnalysis", "keyFactors"],
              additionalProperties: false,
            },
          },
        },
      });
      const rawContent = response.choices[0]?.message?.content;
      const content = typeof rawContent === "string" ? rawContent : null;
      if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI generation failed." });
      let parsed: { recommendation: string; modelProbability: number; aiAnalysis: string; keyFactors: string[] };
      try { parsed = JSON.parse(content); }
      catch { throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI response parsing failed." }); }
      const selected = parsed.recommendation.trim().toLowerCase();
      const selectsHome = selected.includes(String(game.homeTeamName).toLowerCase());
      const selectsAway = selected.includes(String(game.awayTeamName).toLowerCase());
      if (selectsHome === selectsAway) throw new TRPCError({ code: "BAD_REQUEST", message: "The model did not select exactly one team from the supplied market." });
      const chosenOdds = selectsHome ? homeOdds : awayOdds;
      const selectedNoVig = selectsHome ? noVigHome : noVigAway;
      const modelProbability = Number(parsed.modelProbability);
      if (!Number.isFinite(modelProbability) || modelProbability <= 0 || modelProbability >= 1) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "The model returned an invalid probability estimate." });
      }
      const confidenceScore = Math.round(modelProbability * 100);
      const edgeScore = Math.round((modelProbability - selectedNoVig) * 10000) / 100;
      if (edgeScore <= 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The model did not identify positive probability edge against the current no-vig market. No pick was published." });
      const pickDate = gameStartAt.toISOString().slice(0, 10);
      const homeTeam = String(game.homeTeamName);
      const awayTeam = String(game.awayTeamName);
      let inserted: any;
      try {
        [inserted] = await db.insert(picks).values({
          gameId: game.id,
          sportKey: input.sportKey,
          pickDate,
          pickType: "moneyline",
          tier: "premium",
          homeTeam,
          awayTeam,
          recommendation: parsed.recommendation,
          dedupeKey: buildPickDedupeKey({ sportKey: input.sportKey, pickDate, homeTeam, awayTeam, pickType: "moneyline", recommendation: parsed.recommendation }),
          odds: Math.round(chosenOdds),
          confidenceScore,
          edgeScore: String(edgeScore),
          aiAnalysis: parsed.aiAnalysis,
          keyFactors: [...(parsed.keyFactors ?? []), `Market snapshot updated ${dataUpdatedAt.toISOString()}`, `Event starts ${gameStartAt.toISOString()}`, `No-vig market probability ${(selectedNoVig * 100).toFixed(2)}%`],
          result: "pending",
          isActive: true,
          isFeatured: confidenceScore >= 80,
        });
      } catch (error) {
        const dbError = error as { code?: string; errno?: number };
        if (dbError.code === "ER_DUP_ENTRY" || dbError.errno === 1062) {
          throw new TRPCError({ code: "CONFLICT", message: "This exact pick has already been published." });
        }
        throw error;
      }
      const ledgerPickId = await afterPickCreated(inserted, {
        sportKey: input.sportKey, homeTeam, awayTeam, recommendation: parsed.recommendation,
        pickType: "moneyline", odds: Math.round(chosenOdds), confidenceScore, edgeScore, pickDate,
        gameStartAt, tier: "premium",
      });
      if (ledgerPickId === null) {
        await db.update(picks).set({ isActive: false }).where(eq(picks.id, Number((inserted as any).insertId)));
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The pick could not be locked to the public pre-game ledger, so it was not published." });
      }
      const n8nPicksUrl = process.env.N8N_PICKS_WEBHOOK_URL;
      if (n8nPicksUrl) {
        fetch(n8nPicksUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event_type: "pick.created", pick_id: (inserted as any).insertId, sport_key: input.sportKey, secret: process.env.N8N_WEBHOOK_SECRET }),
          signal: AbortSignal.timeout(5000),
        }).catch(error => console.warn("[n8n] picks webhook failed:", error));
      }
      if (confidenceScore >= 80) {
        sendEVAlert({ sport: input.sportKey, team: parsed.recommendation, betType: "moneyline", ev: edgeScore, odds: Math.round(chosenOdds), confidence: confidenceScore })
          .catch(error => console.warn("[picks] EV push alert failed:", error));
      }
      return {
        success: true,
        pick: { ...parsed, id: (inserted as any).insertId, pickType: "moneyline", odds: Math.round(chosenOdds), confidenceScore, edgeScore, gameStartAt: gameStartAt.toISOString() },
      };
    }),
  performance: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) {
      return {
        overall: {
          wins: 0,
          losses: 0,
          pushes: 0,
          winRate: 0,
          roi: 0,
          totalPicks: 0,
          currentStreak: 0,
          longestStreak: 0,
        },
        bySport: [],
        monthlyTrend: [],
        byPickType: [],
      };
    }
    const allPicks = await db
      .select({
        result: picks.result,
        sportKey: picks.sportKey,
        pickType: picks.pickType,
        odds: picks.odds,
        createdAt: picks.createdAt,
      })
      .from(picks)
      .where(eq(picks.isActive, true));
    const settled = allPicks.filter(p => p.result !== "pending");
    const wins = settled.filter(p => p.result === "win").length;
    const losses = settled.filter(p => p.result === "loss").length;
    const pushes = settled.filter(p => p.result === "push").length;
    const total = wins + losses;
    const winRate = total > 0 ? Math.round((wins / total) * 1000) / 10 : 0;

    const totalStaked = total * 100;
    let totalProfit = 0;
    for (const p of settled) {
      if (p.result === "push") continue;
      const o = p.odds ?? -110;
      const profit = o > 0 ? o : 10000 / Math.abs(o);
      if (p.result === "win") totalProfit += profit;
      else totalProfit -= 100;
    }
    const roi =
      totalStaked > 0
        ? Math.round((totalProfit / totalStaked) * 10000) / 100
        : 0;

    const sportMap: Record<
      string,
      {
        wins: number;
        losses: number;
        pushes: number;
        profit: number;
        staked: number;
      }
    > = {};
    for (const p of settled) {
      const s = p.sportKey.toUpperCase();
      if (!sportMap[s])
        sportMap[s] = { wins: 0, losses: 0, pushes: 0, profit: 0, staked: 0 };
      if (p.result === "push") {
        sportMap[s].pushes++;
        continue;
      }
      const o = p.odds ?? -110;
      const payout = o > 0 ? o : 10000 / Math.abs(o);
      if (p.result === "win") {
        sportMap[s].wins++;
        sportMap[s].profit += payout;
        sportMap[s].staked += 100;
      } else {
        sportMap[s].losses++;
        sportMap[s].profit -= 100;
        sportMap[s].staked += 100;
      }
    }
    const bySport = Object.entries(sportMap).map(([sport, s]) => ({
      sport,
      wins: s.wins,
      losses: s.losses,
      pushes: s.pushes,
      winRate:
        s.wins + s.losses > 0
          ? Math.round((s.wins / (s.wins + s.losses)) * 1000) / 10
          : 0,
      roi: s.staked > 0 ? Math.round((s.profit / s.staked) * 10000) / 100 : 0,
    }));

    const typeMap: Record<string, { wins: number; losses: number }> = {};
    for (const p of settled) {
      const t = p.pickType ?? "moneyline";
      if (!typeMap[t]) typeMap[t] = { wins: 0, losses: 0 };
      if (p.result === "win") typeMap[t].wins++;
      else if (p.result === "loss") typeMap[t].losses++;
    }
    const byPickType = Object.entries(typeMap).map(([type, t]) => ({
      type: type.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
      wins: t.wins,
      losses: t.losses,
      winRate:
        t.wins + t.losses > 0
          ? Math.round((t.wins / (t.wins + t.losses)) * 1000) / 10
          : 0,
    }));

    const monthMap: Record<
      string,
      { wins: number; losses: number; profit: number; staked: number }
    > = {};
    for (const p of settled) {
      const d = new Date(p.createdAt);
      const key = d.toLocaleString("en-US", {
        month: "short",
        year: "2-digit",
      });
      if (!monthMap[key])
        monthMap[key] = { wins: 0, losses: 0, profit: 0, staked: 0 };
      if (p.result === "push") continue;
      const o = p.odds ?? -110;
      const payout = o > 0 ? o : 10000 / Math.abs(o);
      if (p.result === "win") {
        monthMap[key].wins++;
        monthMap[key].profit += payout;
        monthMap[key].staked += 100;
      } else {
        monthMap[key].losses++;
        monthMap[key].profit -= 100;
        monthMap[key].staked += 100;
      }
    }
    const monthlyTrend = Object.entries(monthMap)
      .slice(-12)
      .map(([month, m]) => ({
        month: month.split(" ")[0],
        winRate:
          m.wins + m.losses > 0
            ? Math.round((m.wins / (m.wins + m.losses)) * 1000) / 10
            : 0,
        roi: m.staked > 0 ? Math.round((m.profit / m.staked) * 10000) / 100 : 0,
        picks: m.wins + m.losses,
      }));

    const sorted = [...settled].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    let currentStreak = 0;
    for (const p of sorted) {
      if (p.result === "win") currentStreak++;
      else if (p.result === "loss") break;
    }
    let longestStreak = 0;
    let runStreak = 0;
    for (const p of [...sorted].reverse()) {
      if (p.result === "win") {
        runStreak++;
        longestStreak = Math.max(longestStreak, runStreak);
      } else if (p.result === "loss") runStreak = 0;
    }

    return {
      overall: {
        wins,
        losses,
        pushes,
        winRate,
        roi,
        totalPicks: allPicks.length,
        currentStreak,
        longestStreak,
      },
      bySport: bySport.length > 0 ? bySport : [],
      monthlyTrend: monthlyTrend.length > 0 ? monthlyTrend : [],
      byPickType: byPickType.length > 0 ? byPickType : [],
    };
  }),

  recentSettled: publicProcedure
    .input(
      z.object({ limit: z.number().min(1).max(20).default(10) }).optional()
    )
    .query(async ({ input }) => {
      const limit = input?.limit ?? 10;
      const db = await getDb();
      if (!db) return { picks: [] };
      const recent = await db
        .select({
          id: picks.id,
          sportKey: picks.sportKey,
          pickType: picks.pickType,
          homeTeam: picks.homeTeam,
          awayTeam: picks.awayTeam,
          recommendation: picks.recommendation,
          odds: picks.odds,
          confidenceScore: picks.confidenceScore,
          edgeScore: picks.edgeScore,
          result: picks.result,
          tier: picks.tier,
          createdAt: picks.createdAt,
        })
        .from(picks)
        .where(and(eq(picks.isActive, true), sql`${picks.result} != 'pending'`))
        .orderBy(desc(picks.createdAt))
        .limit(limit);
      return { picks: recent };
    }),

  sports: publicProcedure.query(() => SPORTS_LIST),

  archive: publicProcedure
    .input(
      z.object({
        sportKey: z.string().optional(),
        days: z.number().min(1).max(90).optional().default(30),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb();
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - input.days);
      const cutoffStr = cutoff.toISOString().split("T")[0];

      if (!db) return { days: [], sports: SPORTS_LIST };

      const conditions = [
        eq(picks.isActive, true),
        gte(picks.pickDate, cutoffStr),
      ];
      if (input.sportKey) conditions.push(eq(picks.sportKey, input.sportKey));

      const rows = await db
        .select({
          id: picks.id,
          pickDate: picks.pickDate,
          sportKey: picks.sportKey,
          pickType: picks.pickType,
          homeTeam: picks.homeTeam,
          awayTeam: picks.awayTeam,
          recommendation: picks.recommendation,
          odds: picks.odds,
          confidenceScore: picks.confidenceScore,
          result: picks.result,
          tier: picks.tier,
        })
        .from(picks)
        .where(and(...conditions))
        .orderBy(desc(picks.pickDate), desc(picks.confidenceScore))
        .limit(500);

      const byDate = new Map<string, typeof rows>();
      for (const row of rows) {
        const list = byDate.get(row.pickDate) ?? [];
        list.push(row);
        byDate.set(row.pickDate, list);
      }

      return {
        days: Array.from(byDate.entries()).map(([date, dayPicks]) => ({
          date,
          picks: dayPicks,
        })),
        sports: SPORTS_LIST,
      };
    }),

  freeDailyPick: publicProcedure.query(async () => {
    const db = await getDb();
    const today = new Date().toISOString().split("T")[0];
    if (!db) return { pick: null, date: today };
    const [freePick] = await db
      .select()
      .from(picks)
      .where(
        and(
          eq(picks.tier, "free"),
          eq(picks.isActive, true),
          eq(picks.pickDate, today)
        )
      )
      .orderBy(desc(picks.confidenceScore))
      .limit(1);
    if (!freePick) {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const [recentFree] = await db
        .select()
        .from(picks)
        .where(
          and(
            eq(picks.tier, "free"),
            eq(picks.isActive, true),
            gte(picks.pickDate, sevenDaysAgo.toISOString().split("T")[0])
          )
        )
        .orderBy(desc(picks.confidenceScore))
        .limit(1);
      return { pick: recentFree ?? null, date: today };
    }
    return { pick: freePick, date: today };
  }),

  sportCounts: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return {} as Record<string, number>;
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const rows = await db
      .select({ sportKey: picks.sportKey, count: sql<number>`count(*)` })
      .from(picks)
      .where(
        and(
          eq(picks.isActive, true),
          gte(picks.pickDate, sevenDaysAgo.toISOString().split("T")[0])
        )
      )
      .groupBy(picks.sportKey);
    const result: Record<string, number> = {};
    for (const row of rows) {
      result[row.sportKey] = Number(row.count);
    }
    return result;
  }),

  newPickSports: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [] as string[];
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const rows = await db
      .select({ sportKey: picks.sportKey })
      .from(picks)
      .where(and(eq(picks.isActive, true), gte(picks.createdAt, oneDayAgo)))
      .groupBy(picks.sportKey);
    return rows.map(r => r.sportKey);
  }),
});
