import { pickOrganizerRouter } from "./routers/pickOrganizer";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import bcrypt from "bcryptjs";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { sdk } from "./_core/sdk";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import { picksRouter } from "./routers/picks";
import { statsRouter } from "./routers/stats";
import { backtestRouter } from "./routers/backtest";
import { betsRouter, betsExportRouter } from "./routers/bets";
import { leaderboardRouter } from "./routers/leaderboard";
import { subscriptionRouter } from "./routers/subscription";
import { notificationsRouter } from "./routers/notificationsRouter";
import { feedbackRouter } from "./routers/feedback";
import { oddsRouter } from "./routers/odds";
import { polymarketUsRouter } from "./routers/polymarketUs";
import { aiPicksRouter } from "./routers/aiPicks";
import { promoCodeRouter } from "./routers/promoCode";
import { kalshiRouter } from "./routers/kalshi";
import { clvRouter } from "./routers/clv";
import { referralRouter } from "./routers/referral";
import { featureRouter } from "./routers/features";
import { arbitrageRouter } from "./routers/arbitrage";
import { arbitrageOpportunitiesRouter } from "./routers/arbitrageOpportunities";
import { toolsRouter } from "./routers/tools";
import { adminRouter } from "./routers/admin";
import { betsExportPdfRouter } from "./routers/betsExportPdf";
import { pushNotificationsRouter } from "./routers/pushNotifications";
import { ogImageRouter } from "./routers/ogImage";
import { newsletterRouter } from "./routers/newsletter";
import { oddsComparisonRouter } from "./routers/oddsComparison";
import { oddsMathRouter } from "./routers/oddsMath";
import { assistantRouter } from "./routers/assistant";
import { storyGeneratorRouter } from "./routers/storyGenerator";
import { storyHistoryRouter } from "./routers/storyHistory";
import { storyScheduledRouter } from "./routers/storyScheduled";
import { communityAutomationRouter } from "./routers/communityAutomation";
import { blogRouter } from "./routers/blog";
import { evRouter } from "./routers/ev";
import { sharpOpportunitiesRouter } from "./routers/sharpOpportunities";
import { quantRouter } from "./routers/quant";
import { sharpMoneyRouter } from "./routers/sharpMoney";
import { apiKeysRouter } from "./routers/apiKeys";
import { consensusRouter } from "./routers/consensus";
import { trackingRouter } from "./routers/tracking";
import { profileRouter } from "./routers/profile";
import { n8nWebhookRouter } from "./routers/n8nWebhook";
import { antigravityRouter } from "./routers/antigravity";
import { strategyRouter } from "./routers/strategy";
import { pageSpeedRouter } from "./routers/pageSpeed";
import { directoryTrackerRouter } from "./routers/directoryTracker";
import { heartbeatRouter } from "./routers/heartbeat";
import { newsRadarRouter } from "./routers/newsRadar";
import { liveOddsPresetsRouter } from "./routers/liveOddsPresets";
import { aiReviewRouter } from "./routers/aiReview";
import { livePropsRouter } from "./routers/liveProps";
import { signalFusionRouter } from "./routers/signalFusion";
// leaderboardPayouts and draftKings routers disabled — schema not yet migrated
// import { leaderboardPayoutsRouter } from "./routers/leaderboardPayouts";
// import { draftKingsRouter } from "./routers/draftkings";
import * as db from "./db";
import { ENV } from "./_core/env";
import type { User } from "../drizzle/schema";
import { users } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import type { Response, Request } from "express";

function safeUser(user: User) {
  const { passwordHash: _, ...rest } = user;
  return rest;
}

async function issueSessionCookie(
  req: Request,
  res: Response,
  userId: number,
  name: string
) {
  const sessionToken = await sdk.createSessionToken(userId, name, {
    expiresInMs: ONE_YEAR_MS,
  });
  const cookieOptions = getSessionCookieOptions(req);
  res.cookie(COOKIE_NAME, sessionToken, {
    ...cookieOptions,
    maxAge: ONE_YEAR_MS,
  });
}

export const appRouter = router({
  system: systemRouter,
  pickOrganizer: pickOrganizerRouter,
  liveOddsPresets: liveOddsPresetsRouter,
  ogImage: ogImageRouter,
  antigravity: antigravityRouter,
  newsletter: newsletterRouter,
  auth: router({
    me: publicProcedure.query(opts =>
      opts.ctx.user ? safeUser(opts.ctx.user) : null
    ),

    register: publicProcedure
      .input(
        z.object({
          name: z.string().min(1).max(100),
          email: z.string().email(),
          password: z.string().min(8).max(128),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const existing = await db.getUserByEmail(input.email);
        if (existing) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Email already registered",
          });
        }

        const passwordHash = await bcrypt.hash(input.password, 12);
        const user = await db.createUser({
          name: input.name,
          email: input.email,
          passwordHash,
        });

        await issueSessionCookie(
          ctx.req,
          ctx.res,
          user.id,
          user.name ?? input.name
        );

        // Fire n8n email drip sequence (non-blocking, best-effort)
        if (ENV.n8nDripWebhookUrl) {
          fetch(ENV.n8nDripWebhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: input.email,
              name: input.name,
              userId: user.id,
              registeredAt: new Date().toISOString(),
            }),
            signal: AbortSignal.timeout(5000),
          }).catch(e => console.warn("[drip] n8n webhook failed:", e));
        }

        return safeUser(user);
      }),

    login: publicProcedure
      .input(
        z.object({
          email: z.string().email(),
          password: z.string().min(1).max(1024),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const user = await db.getUserByEmail(input.email);
        const invalid =
          !user ||
          !user.passwordHash ||
          !(await bcrypt.compare(input.password, user.passwordHash));
        if (invalid) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Invalid email or password",
          });
        }

        await issueSessionCookie(ctx.req, ctx.res, user!.id, user!.name ?? "");

        return safeUser(user!);
      }),

    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    // Admin-only: promote another user to admin. This was previously a
    // publicProcedure, which let ANY unauthenticated visitor grant themselves
    // (or anyone) admin + a 100-year subscription — a privilege-escalation and
    // revenue hole. The first admin is bootstrapped out-of-band via scripts/seed-admin.ts.
    elevateToAdmin: adminProcedure
      .input(z.object({ email: z.string().email() }))
      .mutation(async ({ input }) => {
        const database = await db.getDb();
        if (!database)
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Database unavailable",
          });
        await database
          .update(users)
          .set({
            role: "admin",
            subscriptionTier: "yearly",
            subscriptionExpiresAt: new Date(
              Date.now() + 100 * 365 * 24 * 60 * 60 * 1000
            ),
          })
          .where(eq(users.email, input.email));
        return { success: true };
      }),

    completeOnboarding: publicProcedure
      .input(
        z.object({
          experienceLevel: z.enum([
            "brand_new",
            "just_started",
            "few_months",
            "experienced_unprofitable",
            "experienced_profitable",
            "years_in",
          ]),
          bettingFrequency: z.enum([
            "occasionally",
            "few_times_week",
            "multiple_times_day",
          ]),
          weeklyBetSize: z.enum([
            "under_100",
            "100_500",
            "1000_5000",
            "over_5000",
          ]),
          onboardingIntent: z.string().min(10),
        })
      )
      .mutation(async ({ input, ctx }) => {
        if (!ctx.user?.id) throw new TRPCError({ code: "UNAUTHORIZED" });

        const database = await db.getDb();
        if (!database) throw new Error("Database unavailable");

        // Determine access tier based on bet size
        let accessTier: "free" | "recreational" | "serious" | "professional" =
          "free";
        if (input.weeklyBetSize === "under_100") accessTier = "recreational";
        else if (input.weeklyBetSize === "100_500") accessTier = "serious";
        else if (
          input.weeklyBetSize === "1000_5000" ||
          input.weeklyBetSize === "over_5000"
        )
          accessTier = "professional";

        // Update user with onboarding data in database
        await database
          .update(users)
          .set({
            experienceLevel: input.experienceLevel,
            bettingFrequency: input.bettingFrequency,
            weeklyBetSize: input.weeklyBetSize,
            onboardingIntent: input.onboardingIntent,
            accessTier,
            applicationStatus: "pending",
            onboardingCompletedAt: new Date(),
          })
          .where(eq(users.id, ctx.user.id as number));
        return { success: true, accessTier };
      }),
  }),
  picks: picksRouter,
  stats: statsRouter,
  backtest: backtestRouter,
  bets: betsRouter,
  betsExport: betsExportRouter,
  leaderboard: leaderboardRouter,
  subscription: subscriptionRouter,
  notifications: notificationsRouter,
  feedback: feedbackRouter,
  odds: oddsRouter,
  polymarketUs: polymarketUsRouter,
  oddsComparison: oddsComparisonRouter,
  oddsMath: oddsMathRouter,
  assistant: assistantRouter,
  aiPicks: aiPicksRouter,
  promoCode: promoCodeRouter,
  kalshi: kalshiRouter,
  clv: clvRouter,
  referral: referralRouter,
  features: featureRouter,
  arbitrage: arbitrageRouter,
  arbitrageOpportunities: arbitrageOpportunitiesRouter,
  tools: toolsRouter,
  admin: adminRouter,
  betsReport: betsExportPdfRouter,
  push: pushNotificationsRouter,
  storyGenerator: storyGeneratorRouter,
  storyHistory: storyHistoryRouter,
  storyScheduled: storyScheduledRouter,
  communityAutomation: communityAutomationRouter,
  blog: blogRouter,
  ev: evRouter,
  quant: quantRouter,
  sharpMoney: sharpMoneyRouter,
  apiKeys: apiKeysRouter,
  consensus: consensusRouter,
  tracking: trackingRouter,
  profile: profileRouter,
  n8nWebhook: n8nWebhookRouter,
  strategy: strategyRouter,
  pageSpeed: pageSpeedRouter,
  directoryTracker: directoryTrackerRouter,
  sharpOpportunities: sharpOpportunitiesRouter,
  heartbeat: heartbeatRouter,
  newsRadar: newsRadarRouter,
  aiReview: aiReviewRouter,
  liveProps: livePropsRouter,
  signalFusion: signalFusionRouter,
});

export type AppRouter = typeof appRouter;
