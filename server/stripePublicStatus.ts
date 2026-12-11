import { SITE_URL } from "../shared/seo-routes";
import { PLANS } from "./routers/subscription";

const STRIPE_WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "invoice.paid",
  "invoice.payment_succeeded",
  "invoice.payment_failed",
  "customer.subscription.updated",
  "customer.subscription.deleted",
] as const;

function getStripeSecret(): string {
  return (
    process.env.CHALKPICKS_STRIPE_SECRET_KEY ??
    process.env.STRIPE_SECRET_KEY ??
    ""
  ).trim();
}

export function getStripePublicStatus() {
  const secret = getStripeSecret();
  const hasValidPriceConfiguration = Object.values(PLANS).every(plan =>
    /^price_[A-Za-z0-9]+$/.test(plan.priceId)
  );
  const checkoutConfigured = Boolean(secret) && hasValidPriceConfiguration;
  const webhookConfigured =
    checkoutConfigured && Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());

  return {
    provider: "Stripe",
    mode: secret.startsWith("sk_live_")
      ? "live"
      : secret
        ? "non_live_or_unverified"
        : "not_configured",
    canonicalWebsite: SITE_URL,
    checkout: {
      configured: checkoutConfigured,
      flow: "hosted Stripe Checkout",
      recurringSubscriptions: true,
      promotionCodes: true,
      supportedPlans: Object.entries(PLANS).map(([id, plan]) => ({
        id,
        name: plan.name,
        amountCents: plan.amountCents,
        currency: "usd",
        interval: plan.interval,
      })),
    },
    billingPortal: {
      configured: checkoutConfigured,
      enabledForCustomers: true,
      returnPath: "/account-settings",
    },
    webhook: {
      configured: webhookConfigured,
      endpoint: `${SITE_URL}/api/stripe/webhook`,
      signatureVerification: true,
      idempotentEntitlementSync: true,
      supportedEvents: [...STRIPE_WEBHOOK_EVENTS],
    },
    entitlementSync: {
      databaseBacked: true,
      activatedFromVerifiedCheckout: true,
      renewalEventsHandled: true,
      cancellationEventsHandled: true,
      paymentFailureEventsHandled: true,
    },
    safety: {
      secretMaterialExposed: false,
      bankDetailsExposed: false,
      publicEndpointIsReadOnly: true,
      paymentActionsRequireAuthenticatedUserFlow: true,
    },
  } as const;
}
