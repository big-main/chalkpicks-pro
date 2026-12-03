import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { z } from "zod/v4";
import { getDb } from "../db";
import { subscriptionOrders, users } from "../../drizzle/schema";
import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import Stripe from "stripe";
import { SITE_URL } from "../../shared/seo-routes";

// Lazy Stripe client — constructing with an empty key throws at import time,
// which would crash the whole server (and every test) when the env var is
// missing. Fail per-request instead so the rest of the site stays up.
let _stripe: Stripe | null = null;
function requireStripe(): Stripe {
  if (_stripe) return _stripe;
  const key =
    process.env.CHALKPICKS_STRIPE_SECRET_KEY ?? process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "Payments are temporarily unavailable. Please try again shortly.",
    });
  }
  _stripe = new Stripe(key);
  return _stripe;
}

// Free trial removed (Jul 30, 2026) — subscriptions bill immediately at checkout.
// Kept as a constant so a trial can be re-enabled easily if marketing changes.
export const TRIAL_DAYS = 0;

/**
 * Keep expected tRPC validation/configuration errors intact. Unexpected Stripe
 * failures are logged server-side but never expose provider details to clients.
 */
export function toCheckoutError(error: unknown): TRPCError {
  if (error instanceof TRPCError) return error;

  const detail = error instanceof Error ? error.message : String(error);
  console.error("[Checkout] Stripe session creation failed:", detail);
  return new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: "We could not start secure checkout. Please try again shortly.",
  });
}

const CANONICAL_HOSTS = new Set([
  "chalkpicks.pro",
  "www.chalkpicks.pro",
  "chalkpicks.live",
  "www.chalkpicks.live",
]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** Keep Stripe return URLs on ChalkPicks-controlled hosts. */
export function resolveCheckoutOrigin(requested: string | undefined): string {
  if (!requested) return SITE_URL;

  try {
    const url = new URL(requested);
    if (
      LOCAL_HOSTS.has(url.hostname) &&
      process.env.NODE_ENV !== "production"
    ) {
      return url.origin;
    }
    if (url.protocol === "https:" && CANONICAL_HOSTS.has(url.hostname)) {
      return SITE_URL;
    }
  } catch {
    // Fall back to the canonical site for malformed or untrusted origins.
  }

  return SITE_URL;
}

export const PLANS = {
  daily: {
    name: "Basic",
    priceId:
      process.env.STRIPE_PRICE_BASIC_MONTHLY ??
      "price_1TyE4dJXlShpHPhg9dzcCcI3",
    amountCents: 999,
    interval: "month",
    description: "Essential picks for casual bettors",
    features: [
      "All premium picks daily",
      "AI analysis & confidence scores",
      "Player props & live odds",
      "Email alerts",
    ],
    badge: "Starter",
  },
  monthly: {
    name: "Pro",
    priceId:
      process.env.STRIPE_PRICE_PRO_MONTHLY ?? "price_1TyE4dJXlShpHPhgkvMuFmfz",
    amountCents: 1999,
    interval: "month",
    description: "Best value for serious bettors",
    features: [
      "All premium picks daily",
      "AI picks generator",
      "Backtesting engine",
      "Bet tracker & analytics",
      "Leaderboard access",
      "Priority email support",
      "Daily pick alerts",
    ],
    badge: "Most Popular",
    popular: true,
  },
  yearly: {
    name: "Elite",
    priceId:
      process.env.STRIPE_PRICE_ELITE_YEARLY ?? "price_1TyE4dJXlShpHPhg8rAyn1VZ",
    amountCents: 5999,
    interval: "year",
    description: "Maximum savings for pros",
    features: [
      "Everything in Pro",
      "Early access to new features",
      "Advanced backtesting",
      "Custom AI pick generation",
      "VIP Discord access",
      "1-on-1 strategy sessions",
    ],
    badge: "Best Value",
    savings: "Save $14/mo vs Pro",
  },
};

export const subscriptionRouter = router({
  plans: publicProcedure.query(() => PLANS),

  createCheckout: protectedProcedure
    .input(
      z.object({
        tier: z.enum(["daily", "monthly", "yearly"]),
        origin: z.string(),
        promoCode: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const plan = PLANS[input.tier];
      if (!plan) throw new TRPCError({ code: "BAD_REQUEST" });

      // Look up Stripe promotion code if user provided one
      let stripePromotionCodeId: string | undefined;
      let promoCodeDbId: string = "";

      if (input.promoCode) {
        // Validate against our DB first
        const { validatePromoCode, getPromoCodeByCode } = await import("../db");
        const validation = await validatePromoCode(input.promoCode, input.tier);

        if (!validation.valid) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: validation.message || "Invalid promo code",
          });
        }

        const promo = await getPromoCodeByCode(input.promoCode);
        if (promo) {
          promoCodeDbId = promo.id.toString();
        }

        // Find the Stripe promotion code by code string
        try {
          const promoCodes = await requireStripe().promotionCodes.list({
            code: input.promoCode.toUpperCase(),
            active: true,
            limit: 1,
          });
          if (promoCodes.data.length > 0) {
            stripePromotionCodeId = promoCodes.data[0].id;
          }
        } catch (err) {
          console.warn("[Checkout] Failed to look up Stripe promo code:", err);
        }
      }

      try {
        const origin = resolveCheckoutOrigin(input.origin);
        // Build session params using actual Stripe price IDs
        const isSubscription =
          plan.interval === "month" || plan.interval === "year";
        const sessionParams: any = {
          mode: isSubscription ? "subscription" : "payment",
          payment_method_types: ["card"],
          customer_email: ctx.user.email ?? undefined,
          line_items: [
            {
              price: plan.priceId,
              quantity: 1,
            },
          ],
          // No free trial — subscriptions are charged immediately at checkout.
          // (Setting TRIAL_DAYS > 0 re-enables a Stripe trial if ever needed.)
          ...(isSubscription && TRIAL_DAYS > 0
            ? { subscription_data: { trial_period_days: TRIAL_DAYS } }
            : {}),
          success_url: `${origin}/payment/success?tier=${input.tier}&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/pricing`,
          client_reference_id: ctx.user.id.toString(),
          metadata: {
            user_id: ctx.user.id.toString(),
            customer_email: ctx.user.email ?? "",
            customer_name: ctx.user.name ?? "",
            tier: input.tier,
            promoCodeId: promoCodeDbId,
            promoCode: input.promoCode ?? "",
          },
        };

        // Apply the Stripe promotion code discount
        if (stripePromotionCodeId) {
          // When we have a matching Stripe promo code, apply it directly
          sessionParams.discounts = [{ promotion_code: stripePromotionCodeId }];
        } else if (!input.promoCode) {
          // If no promo code provided, allow users to enter one at Stripe checkout
          sessionParams.allow_promotion_codes = true;
        } else if (input.promoCode) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This promotion code is not available for checkout.",
          });
        }

        const session =
          await requireStripe().checkout.sessions.create(sessionParams);

        if (!session.url) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message:
              "Stripe did not return a checkout URL. Please try again shortly.",
          });
        }

        return { url: session.url };
      } catch (err: unknown) {
        throw toCheckoutError(err);
      }
    }),

  mySubscription: protectedProcedure.query(async ({ ctx }) => {
    // Admins receive the same entitlement shape as Elite so every existing
    // client-side subscription gate resolves consistently.
    if (ctx.user.role === "admin") {
      return {
        tier: "yearly",
        expiresAt: null,
        isActive: true,
        accountBalance: 0,
        isAdmin: true,
        unlimitedCredits: true,
      };
    }

    const db = await getDb();
    if (!db)
      return {
        tier: "free",
        expiresAt: null,
        isActive: false,
        accountBalance: 0,
      };

    const user = await db
      .select({
        subscriptionTier: users.subscriptionTier,
        subscriptionExpiresAt: users.subscriptionExpiresAt,
        stripeSubscriptionId: users.stripeSubscriptionId,
        accountBalance: users.accountBalance,
      })
      .from(users)
      .where(eq(users.id, ctx.user.id))
      .limit(1);

    const u = user[0];
    if (!u)
      return {
        tier: "free",
        expiresAt: null,
        isActive: false,
        accountBalance: 0,
      };

    const isActive =
      u.subscriptionTier !== "free" &&
      (!u.subscriptionExpiresAt || u.subscriptionExpiresAt > new Date());

    return {
      tier: u.subscriptionTier === "trial" ? "trial" : u.subscriptionTier,
      expiresAt: u.subscriptionExpiresAt,
      isActive,
      accountBalance: parseFloat(u.accountBalance.toString()),
      isAdmin: false,
      unlimitedCredits: isActive && u.subscriptionTier === "yearly",
    };
  }),

  // Called after successful payment
  activate: protectedProcedure
    .input(
      z.object({
        sessionId: z.string(),
        tier: z.enum(["daily", "monthly", "yearly"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      let session: Stripe.Checkout.Session;
      try {
        session = await requireStripe().checkout.sessions.retrieve(
          input.sessionId,
          { expand: ["subscription"] }
        );
      } catch {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "We could not verify this checkout with Stripe. Please contact support before trying again.",
        });
      }

      const sessionUserId = Number(
        session.metadata?.user_id ?? session.client_reference_id ?? 0
      );
      const sessionTier = session.metadata?.tier;
      const expectedTier = input.tier;
      const paymentVerified =
        session.mode === "subscription" &&
        (session.payment_status === "paid" ||
          session.payment_status === "no_payment_required") &&
        session.status === "complete" &&
        sessionUserId === ctx.user.id &&
        sessionTier === expectedTier &&
        Boolean(session.subscription);

      if (!paymentVerified) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "This Stripe checkout is not complete or does not match your account.",
        });
      }

      if (!session.subscription) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This checkout does not contain a verified subscription.",
        });
      }

      const stripeSubscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : session.subscription.id;

      const now = new Date();
      const expiresAt = new Date(now);
      const subscriptionTier: "daily" | "monthly" | "yearly" = input.tier;

      // Grant access matching the plan's real billing interval, not the legacy
      // tier-key name (the "daily" key is now the monthly "Basic" plan).
      if (PLANS[input.tier].interval === "year") {
        expiresAt.setFullYear(expiresAt.getFullYear() + 1);
      } else {
        expiresAt.setMonth(expiresAt.getMonth() + 1);
      }

      await db
        .update(users)
        .set({
          subscriptionTier,
          subscriptionExpiresAt: expiresAt,
          stripeSubscriptionId,
          // Persist the Stripe customer id (when the session resolved) so the
          // billing portal works even if the webhook hasn't landed yet.
          ...(session.customer
            ? { stripeCustomerId: session.customer.toString() }
            : {}),
        })
        .where(eq(users.id, ctx.user.id));

      // Record order
      await db.insert(subscriptionOrders).values({
        userId: ctx.user.id,
        stripeSessionId: input.sessionId,
        stripeSubscriptionId,
        tier: input.tier,
        status: "active",
        amountCents: PLANS[input.tier].amountCents,
        currency: "usd",
        startsAt: now,
        expiresAt,
      });

      return { success: true, tier: input.tier, expiresAt };
    }),

  cancelSubscription: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

    const user = await db
      .select({
        stripeSubscriptionId: users.stripeSubscriptionId,
      })
      .from(users)
      .where(eq(users.id, ctx.user.id))
      .limit(1);

    const u = user[0];
    if (u?.stripeSubscriptionId) {
      try {
        await requireStripe().subscriptions.cancel(u.stripeSubscriptionId);
      } catch {
        // Subscription may already be canceled
      }
    }

    await db
      .update(users)
      .set({
        subscriptionTier: "free",
        subscriptionExpiresAt: null,
        stripeSubscriptionId: null,
      })
      .where(eq(users.id, ctx.user.id));

    return { success: true };
  }),

  getBillingPortalUrl: protectedProcedure
    .input(
      z.object({
        origin: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const user = await db
        .select({
          stripeCustomerId: users.stripeCustomerId,
        })
        .from(users)
        .where(eq(users.id, ctx.user.id))
        .limit(1);

      const u = user[0];
      if (!u?.stripeCustomerId) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "No Stripe customer found",
        });
      }

      try {
        const session = await requireStripe().billingPortal.sessions.create({
          customer: u.stripeCustomerId,
          return_url: resolveCheckoutOrigin(input.origin) + "/account-settings",
        });
        return { url: session.url };
      } catch (err) {
        console.error("Stripe billing portal error:", err);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create billing portal session",
        });
      }
    }),
});
