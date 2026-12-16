/**
 * Admin Router — Application Review, User Management, System Controls
 *
 * Handles the Edge Terminal application review workflow:
 * - List pending applications
 * - Approve/reject applications with 24-hour response target
 * - Manage user tiers and access levels
 */
import { z } from "zod";
import { adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { users } from "../../drizzle/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import {
  resolveGameResults,
  syncGameScores,
} from "../services/gameResultsResolver";
import { oddsApiCache } from "../services/oddsApiCache";
import {
  postMorningPickToDiscord,
  postSteamAlertToDiscord,
} from "../services/discordBot";
import { ENV } from "../_core/env";
import { runCloudSync } from "../handlers/cloudSyncHandler";
import { getLiveStatsRuntime } from "../services/liveStatsRuntime";
import { recordLiveCoordinatorTelemetry } from "../services/cockroachSidecarTelemetry";

export const adminRouter = router({
  /** Safe operational status for the dedicated cloud-sync worker. */
  cloudSyncStatus: adminProcedure.query(() => ({
    available:
      process.env.NODE_ENV !== "production" ||
      process.env.CLOUD_SYNC_WORKER_ENABLED === "true",
    message:
      process.env.NODE_ENV === "production" &&
      process.env.CLOUD_SYNC_WORKER_ENABLED !== "true"
        ? "Cloud sync is unavailable because the dedicated worker is not connected."
        : "Cloud sync is ready to retry.",
  })),

  /** Retry the protected sync from an authenticated admin surface. */
  retryCloudSync: adminProcedure.mutation(async () => {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.CLOUD_SYNC_WORKER_ENABLED !== "true"
    ) {
      return {
        ok: false,
        timestamp: new Date().toISOString(),
        message:
          "Cloud sync is unavailable because the dedicated worker is not connected. Retry after the worker is restored.",
      };
    }
    return runCloudSync();
  }),

  /**
   * Get all pending applications for review
   */
  getPendingApplications: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db)
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Database unavailable",
      });

    const pending = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        experienceLevel: users.experienceLevel,
        bettingFrequency: users.bettingFrequency,
        weeklyBetSize: users.weeklyBetSize,
        onboardingIntent: users.onboardingIntent,
        accessTier: users.accessTier,
        applicationStatus: users.applicationStatus,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.applicationStatus, "pending"))
      .orderBy(desc(users.createdAt));

    return pending;
  }),

  /**
   * Get all applications (any status) for admin dashboard
   */
  getAllApplications: adminProcedure
    .input(
      z.object({
        status: z
          .enum(["all", "pending", "approved", "rejected", "not_applied"])
          .optional()
          .default("all"),
        limit: z.number().optional().default(50),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database unavailable",
        });

      const conditions = [];
      if (input.status !== "all") {
        conditions.push(eq(users.applicationStatus, input.status));
      }

      const apps = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          experienceLevel: users.experienceLevel,
          bettingFrequency: users.bettingFrequency,
          weeklyBetSize: users.weeklyBetSize,
          onboardingIntent: users.onboardingIntent,
          accessTier: users.accessTier,
          applicationStatus: users.applicationStatus,
          applicationReviewedAt: users.applicationReviewedAt,
          createdAt: users.createdAt,
          subscriptionTier: users.subscriptionTier,
        })
        .from(users)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(users.createdAt))
        .limit(input.limit);

      return apps;
    }),

  /**
   * Approve an application — grants access tier and updates status
   */
  approveApplication: adminProcedure
    .input(
      z.object({
        userId: z.number(),
        accessTier: z
          .enum(["recreational", "serious", "professional"])
          .optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database unavailable",
        });

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, input.userId))
        .limit(1);
      if (!user)
        throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });

      const tier = input.accessTier || user.accessTier || "recreational";

      await db
        .update(users)
        .set({
          applicationStatus: "approved",
          accessTier: tier,
          applicationReviewedAt: new Date(),
          applicationReviewedBy: ctx.user.id as number,
        })
        .where(eq(users.id, input.userId));

      return { success: true, userId: input.userId, accessTier: tier };
    }),

  /**
   * Reject an application
   */
  rejectApplication: adminProcedure
    .input(
      z.object({
        userId: z.number(),
        reason: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database unavailable",
        });

      await db
        .update(users)
        .set({
          applicationStatus: "rejected",
          applicationReviewedAt: new Date(),
          applicationReviewedBy: ctx.user.id as number,
        })
        .where(eq(users.id, input.userId));

      return { success: true, userId: input.userId };
    }),

  /**
   * Get application stats for admin dashboard
   */
  getApplicationStats: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db)
      return {
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        avgResponseHours: 0,
      };

    const stats = await db
      .select({
        status: users.applicationStatus,
        count: sql<number>`count(*)`,
      })
      .from(users)
      .where(sql`${users.applicationStatus} != 'not_applied'`)
      .groupBy(users.applicationStatus);

    const result = {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
      avgResponseHours: 24,
    };
    for (const s of stats) {
      const count = Number(s.count);
      result.total += count;
      if (s.status === "pending") result.pending = count;
      else if (s.status === "approved") result.approved = count;
      else if (s.status === "rejected") result.rejected = count;
    }

    return result;
  }),

  /**
   * Manually trigger game results resolution
   */
  resolveResults: adminProcedure.mutation(async () => {
    const results = await resolveGameResults();
    return results;
  }),

  /**
   * Manually trigger game score sync
   */
  syncScores: adminProcedure.mutation(async () => {
    const synced = await syncGameScores();
    return { synced };
  }),

  /**
   * Get all users with their tiers for management
   */
  getUsers: adminProcedure
    .input(
      z.object({
        limit: z.number().optional().default(50),
        offset: z.number().optional().default(0),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database unavailable",
        });

      const userList = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          subscriptionTier: users.subscriptionTier,
          accessTier: users.accessTier,
          applicationStatus: users.applicationStatus,
          totalBets: users.totalBets,
          winningBets: users.winningBets,
          createdAt: users.createdAt,
          lastSignedIn: users.lastSignedIn,
        })
        .from(users)
        .orderBy(desc(users.lastSignedIn))
        .limit(input.limit)
        .offset(input.offset);

      const [countResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(users);

      return { users: userList, total: Number(countResult?.count || 0) };
    }),

  /**
   * Update user tier/role
   */
  updateUserTier: adminProcedure
    .input(
      z.object({
        userId: z.number(),
        subscriptionTier: z
          .enum(["free", "trial", "daily", "monthly", "yearly"])
          .optional(),
        accessTier: z
          .enum(["free", "recreational", "serious", "professional"])
          .optional(),
        role: z.enum(["user", "admin"]).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database unavailable",
        });

      const updates: Record<string, any> = {};
      if (input.subscriptionTier)
        updates.subscriptionTier = input.subscriptionTier;
      if (input.accessTier) updates.accessTier = input.accessTier;
      if (input.role) updates.role = input.role;

      if (Object.keys(updates).length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No updates provided",
        });
      }

      await db.update(users).set(updates).where(eq(users.id, input.userId));
      return { success: true };
    }),

  // ─── Odds API Cache Controls ──────────────────────────────────────────────

  /** Get cache statistics */
  getCacheStats: adminProcedure.query(async () => {
    return oddsApiCache.getStats();
  }),

  /** Purge all cached odds data */
  purgeAllCache: adminProcedure.mutation(async () => {
    await oddsApiCache.purgeAll();
    return { success: true, message: "All odds cache purged" };
  }),

  /** Purge cache for a specific sport */
  purgeSportCache: adminProcedure
    .input(z.object({ sport: z.string() }))
    .mutation(async ({ input }) => {
      await oddsApiCache.purgeSport(input.sport);
      return { success: true, message: `Cache purged for ${input.sport}` };
    }),

  /** Reset quota counter (for new billing month) */
  resetQuota: adminProcedure.mutation(async () => {
    oddsApiCache.resetQuota();
    return { success: true, message: "Quota counter reset" };
  }),

  /** Read-only live NBA coordinator telemetry. */
  liveCoordinatorStatus: adminProcedure.query(() => {
    const runtime = getLiveStatsRuntime();
    const status = runtime.getStatus();
    void recordLiveCoordinatorTelemetry(status);
    return status;
  }),

  /** Force one centralized live scan; never places wagers. */
  refreshLiveCoordinator: adminProcedure.mutation(async () => {
    const runtime = getLiveStatsRuntime();
    const result = await runtime.scan(true);
    void recordLiveCoordinatorTelemetry(runtime.getStatus());
    return { result, status: runtime.getStatus(), readOnly: true };
  }),

  // ─── Social Media Test Posts ──────────────────────────────────────────────

  /** Send a test post to Discord (#free-daily-pick) and Telegram */
  sendTestPost: adminProcedure.mutation(async () => {
    const results: Record<string, { success: boolean; error?: string }> = {};

    // Discord — morning pick channel
    if (ENV.discordWebhookUrl) {
      results.discord = await postMorningPickToDiscord();
    } else {
      results.discord = {
        success: false,
        error: "DISCORD_WEBHOOK_URL not set",
      };
    }

    // Discord — steam alerts channel
    if (ENV.discordSteamWebhookUrl) {
      results.discordSteam = await postSteamAlertToDiscord({
        homeTeam: "Test Home",
        awayTeam: "Test Away",
        sportKey: "americanfootball_nfl",
        lineMove: "-3 → -4.5",
        bookmaker: "DraftKings",
        edgeScore: 4.2,
      });
    } else {
      results.discordSteam = {
        success: false,
        error: "DISCORD_STEAM_WEBHOOK_URL not set",
      };
    }

    // Telegram
    if (ENV.telegramBotToken && ENV.telegramChatId) {
      try {
        const msg = `🧪 *ChalkPicks Test Post*\n\nBot is live and connected. Daily picks will be posted here at 8 AM PT.\n\n[View Picks →](https://chalkpicks.live/picks)`;
        const tgRes = await fetch(
          `https://api.telegram.org/bot${ENV.telegramBotToken}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: ENV.telegramChatId,
              text: msg,
              parse_mode: "Markdown",
            }),
          }
        );
        const tgJson = (await tgRes.json()) as {
          ok: boolean;
          description?: string;
        };
        results.telegram = tgJson.ok
          ? { success: true }
          : { success: false, error: tgJson.description };
      } catch (err: any) {
        results.telegram = { success: false, error: err?.message };
      }
    } else {
      results.telegram = {
        success: false,
        error: "TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not set",
      };
    }

    return { results };
  }),
});
