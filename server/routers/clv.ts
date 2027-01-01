import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  protectedProcedure,
  premiumProcedure,
  publicProcedure,
  router,
} from "../_core/trpc";
import { getDb } from "../db";
import { userBets } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";
import { getModelClvSkill } from "../_core/clv-skill";
import { getLedgerByHash, getRecentLedger } from "../_core/pick-ledger";

export const clvRouter = router({
  /**
   * Public platform CLV Skill Rating (ledger-backed).
   * Chess-style skill driven only by graded pick_ledger CLV — not win rate.
   */
  modelSkill: publicProcedure.query(async () => {
    return getModelClvSkill();
  }),

  /**
   * Public verify endpoint data for /verify/:hash
   * Proves a pick was locked pre-game and whether it was graded.
   */
  getRecentLedger: publicProcedure
    .input(
      z.object({ limit: z.number().min(1).max(50).default(10) }).optional()
    )
    .query(async ({ input }) => {
      try {
        const entries = await getRecentLedger(input?.limit ?? 10);
        return { entries };
      } catch (error) {
        console.warn("[CLV] recent ledger lookup failed:", error);
        throw new TRPCError({
          code: "SERVICE_UNAVAILABLE",
          message: "Verification is temporarily unavailable.",
        });
      }
    }),

  verifyByHash: publicProcedure
    .input(z.object({ hash: z.string().min(16).max(64) }))
    .query(async ({ input }) => {
      let row: Awaited<ReturnType<typeof getLedgerByHash>>;
      try {
        row = await getLedgerByHash(input.hash);
      } catch (error) {
        console.warn("[CLV] hash verification failed:", error);
        throw new TRPCError({
          code: "SERVICE_UNAVAILABLE",
          message: "Verification is temporarily unavailable.",
        });
      }
      if (!row) return { found: false as const, entry: null };
      let payload: Record<string, any> = {};
      try {
        payload =
          typeof row.payloadJson === "string"
            ? JSON.parse(row.payloadJson)
            : (row.payloadJson ?? {});
      } catch {
        payload = {};
      }
      return {
        found: true as const,
        entry: {
          pickId: row.pickId,
          contentHash: row.contentHash,
          lockedAt: row.lockedAt,
          gameStartAt: row.gameStartAt,
          recommendation: row.recommendation,
          sportKey: row.sportKey,
          homeTeam: row.homeTeam,
          awayTeam: row.awayTeam,
          lineAtLock: row.lineAtLock,
          oddsAtLock: payload.oddsAtLock ?? null,
          confidenceScore: payload.confidenceScore ?? null,
          edgeScore: payload.edgeScore ?? null,
          pickType: payload.pickType ?? null,
          marketSource: payload.marketSource ?? null,
          marketSnapshotAt: payload.marketSnapshotAt ?? null,
          marketSelection: payload.marketSelection ?? null,
          marketPoint: payload.marketPoint ?? null,
          closingLine: row.closingLine,
          clvValue: row.clvValue,
          result: row.result,
          gradedAt: row.gradedAt,
          payload,
        },
      };
    }),

  getClvStats: premiumProcedure.query(async ({ ctx }) => {
    const userId = ctx.user?.id;
    if (!userId) return null;

    const database = await getDb();
    if (!database) return null;

    const bets = await database
      .select()
      .from(userBets)
      .where(eq(userBets.userId, userId));

    const stats = {
      totalBets: bets.length,
      winningBets: bets.filter((b: any) => b.result === "win").length,
      losingBets: bets.filter((b: any) => b.result === "loss").length,
      pushBets: bets.filter((b: any) => b.result === "push").length,
      pendingBets: bets.filter((b: any) => b.result === "pending").length,
      betsWithCLV: bets.filter((b: any) => b.clvValue !== null).length,
      averageCLV: calculateAverageCLV(bets),
      positiveCLVBets: bets.filter((b: any) => b.clvValue && b.clvValue > 0)
        .length,
      negativeCLVBets: bets.filter((b: any) => b.clvValue && b.clvValue < 0)
        .length,
      totalProfit: bets.reduce(
        (sum: number, b: any) => sum + parseFloat(b.profit?.toString() || "0"),
        0
      ),
      profitWithPositiveCLV: bets
        .filter((b: any) => b.clvValue && b.clvValue > 0)
        .reduce(
          (sum: number, b: any) =>
            sum + parseFloat(b.profit?.toString() || "0"),
          0
        ),
      profitWithNegativeCLV: bets
        .filter((b: any) => b.clvValue && b.clvValue < 0)
        .reduce(
          (sum: number, b: any) =>
            sum + parseFloat(b.profit?.toString() || "0"),
          0
        ),
      winRateOverall:
        bets.length > 0
          ? (bets.filter((b: any) => b.result === "win").length / bets.length) *
            100
          : 0,
      winRateWithPositiveCLV:
        bets.filter((b: any) => b.clvValue && b.clvValue > 0).length > 0
          ? (bets.filter(
              (b: any) => b.clvValue && b.clvValue > 0 && b.result === "win"
            ).length /
              bets.filter((b: any) => b.clvValue && b.clvValue > 0).length) *
            100
          : 0,
      winRateWithNegativeCLV:
        bets.filter((b: any) => b.clvValue && b.clvValue < 0).length > 0
          ? (bets.filter(
              (b: any) => b.clvValue && b.clvValue < 0 && b.result === "win"
            ).length /
              bets.filter((b: any) => b.clvValue && b.clvValue < 0).length) *
            100
          : 0,
      betsWithSharpMoney: bets.filter((b: any) => b.sharpMoney === true).length,
      winRateWithSharpMoney:
        bets.filter((b: any) => b.sharpMoney === true).length > 0
          ? (bets.filter(
              (b: any) => b.sharpMoney === true && b.result === "win"
            ).length /
              bets.filter((b: any) => b.sharpMoney === true).length) *
            100
          : 0,
    };

    return stats;
  }),

  getClvByBetType: premiumProcedure.query(async ({ ctx }) => {
    const userId = ctx.user?.id;
    if (!userId) return [];

    const database = await getDb();
    if (!database) return [];

    const bets = await database
      .select()
      .from(userBets)
      .where(eq(userBets.userId, userId));

    const betTypes = [
      "moneyline",
      "spread",
      "over_under",
      "player_prop",
      "parlay",
    ];
    const breakdown = betTypes.map(type => {
      const typeBets = bets.filter((b: any) => b.betType === type);
      return {
        betType: type,
        count: typeBets.length,
        wins: typeBets.filter((b: any) => b.result === "win").length,
        losses: typeBets.filter((b: any) => b.result === "loss").length,
        winRate:
          typeBets.length > 0
            ? (typeBets.filter((b: any) => b.result === "win").length /
                typeBets.length) *
              100
            : 0,
        averageCLV: calculateAverageCLV(typeBets),
        totalProfit: typeBets.reduce(
          (sum: number, b: any) =>
            sum + parseFloat(b.profit?.toString() || "0"),
          0
        ),
      };
    });

    return breakdown.filter(b => b.count > 0);
  }),

  recordClv: premiumProcedure
    .input(
      z.object({
        betId: z.number(),
        closingLineOdds: z.number(),
        bookmakerName: z.string().optional(),
        sharpMoney: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.user?.id;
      if (!userId) throw new Error("Unauthorized");

      const database = await getDb();
      if (!database) throw new Error("Database unavailable");

      const bet = await database
        .select()
        .from(userBets)
        .where(and(eq(userBets.id, input.betId), eq(userBets.userId, userId)))
        .limit(1);

      if (!bet || bet.length === 0) throw new Error("Bet not found");

      const clvValue = calculateCLV(
        parseInt(bet[0].odds?.toString() || "0"),
        input.closingLineOdds
      );
      const lineMovement =
        input.closingLineOdds - parseInt(bet[0].odds?.toString() || "0");

      await database
        .update(userBets)
        .set({
          closingLineOdds: input.closingLineOdds,
          clvValue: clvValue.toString() as any,
          lineMovement: lineMovement,
          bookmakerName: input.bookmakerName,
          sharpMoney: input.sharpMoney || false,
          closingLineTime: new Date(),
        })
        .where(eq(userBets.id, input.betId));

      return { clvValue, lineMovement };
    }),

  getBestClvBets: premiumProcedure.query(async ({ ctx }) => {
    const userId = ctx.user?.id;
    if (!userId) return [];

    const database = await getDb();
    if (!database) return [];

    const bets = await database
      .select()
      .from(userBets)
      .where(eq(userBets.userId, userId));

    return bets
      .filter((b: any) => b.clvValue !== null)
      .sort((a: any, b: any) => (b.clvValue || 0) - (a.clvValue || 0))
      .slice(0, 10);
  }),

  getWorstClvBets: premiumProcedure.query(async ({ ctx }) => {
    const userId = ctx.user?.id;
    if (!userId) return [];

    const database = await getDb();
    if (!database) return [];

    const bets = await database
      .select()
      .from(userBets)
      .where(eq(userBets.userId, userId));

    return bets
      .filter((b: any) => b.clvValue !== null)
      .sort((a: any, b: any) => (a.clvValue || 0) - (b.clvValue || 0))
      .slice(0, 10);
  }),

  getClvInsights: premiumProcedure.query(async ({ ctx }) => {
    const userId = ctx.user?.id;
    if (!userId) return null;

    const database = await getDb();
    if (!database) return null;

    const bets = await database
      .select()
      .from(userBets)
      .where(eq(userBets.userId, userId));

    const totalBets = bets.length;
    const positiveCLVBets = bets.filter(
      (b: any) => b.clvValue && b.clvValue > 0
    ).length;
    const negativeCLVBets = bets.filter(
      (b: any) => b.clvValue && b.clvValue < 0
    ).length;
    const betsWithCLV = bets.filter((b: any) => b.clvValue !== null).length;
    const betsWithSharpMoney = bets.filter(
      (b: any) => b.sharpMoney === true
    ).length;

    const insights: Array<{
      title: string;
      message: string;
      severity: string;
    }> = [];

    if (positiveCLVBets > 0 && negativeCLVBets > 0) {
      insights.push({
        title: "CLV Analysis",
        message: `You have ${positiveCLVBets} bets with positive CLV and ${negativeCLVBets} with negative CLV`,
        severity: "info",
      });
    }

    if (betsWithSharpMoney > 0) {
      insights.push({
        title: "Sharp Money Detected",
        message: `Identified ${betsWithSharpMoney} bets with sharp money activity`,
        severity: "success",
      });
    }

    if (betsWithCLV < totalBets * 0.5 && totalBets > 0) {
      insights.push({
        title: "Low CLV Coverage",
        message: `Only ${((betsWithCLV / totalBets) * 100).toFixed(0)}% of bets have CLV data`,
        severity: "warning",
      });
    }

    return insights;
  }),
});

function calculateCLV(betOdds: number, closingLineOdds: number): number {
  const betDecimal = oddsToDecimal(betOdds);
  const closingDecimal = oddsToDecimal(closingLineOdds);
  return (closingDecimal / betDecimal - 1) * 100;
}

function oddsToDecimal(americanOdds: number): number {
  if (americanOdds > 0) {
    return 1 + americanOdds / 100;
  } else {
    return 1 + 100 / Math.abs(americanOdds);
  }
}

function calculateAverageCLV(bets: any[]): number {
  const betsWithCLV = bets.filter((b: any) => b.clvValue !== null);
  if (betsWithCLV.length === 0) return 0;
  return (
    betsWithCLV.reduce((sum: number, b: any) => sum + (b.clvValue || 0), 0) /
    betsWithCLV.length
  );
}
