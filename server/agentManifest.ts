import { SITE_URL } from "../shared/seo-routes";
import { getStripePublicStatus } from "./stripePublicStatus";

export function getAgentManifest() {
  return {
    schemaVersion: "1.0",
    name: "ChalkPicks Pro",
    description:
      "Sports analytics, odds education, and subscription platform with public read-only discovery surfaces.",
    generatedAt: new Date().toISOString(),
    canonicalWebsite: SITE_URL,
    discovery: {
      llmsTxt: `${SITE_URL}/llms.txt`,
      robotsTxt: `${SITE_URL}/robots.txt`,
      openapi: `${SITE_URL}/openapi.json`,
      apiDocs: `${SITE_URL}/api/docs`,
      health: `${SITE_URL}/health`,
      agentHealth: `${SITE_URL}/api/agent/health`,
      stripeStatus: `${SITE_URL}/api/stripe/status`,
      webMcp: {
        availableInBrowser: true,
        registration: "deferred-global-widget",
        tools: [
          "chalkpicks_get_picks",
          "chalkpicks_get_performance",
          "chalkpicks_calculate_parlay",
          "chalkpicks_convert_odds",
        ],
      },
    },
    capabilities: {
      publicReadOnly: [
        "published pages and methodology",
        "public free picks when available",
        "settled performance summaries",
        "odds calculators and educational tools",
        "API documentation and service health metadata",
        "Stripe checkout capability metadata",
      ],
      authenticatedReadOnly: [
        "account subscription status",
        "customer billing portal access",
        "user-specific picks and analytics according to account entitlements",
      ],
      authenticatedWrites: [
        "account registration and login",
        "Stripe Checkout session creation",
        "billing portal session creation",
        "user preferences and tracked bets",
      ],
    },
    agentGuidance: {
      preferredOrder: [
        `${SITE_URL}/llms.txt`,
        `${SITE_URL}/api/agent/manifest`,
        `${SITE_URL}/openapi.json`,
        `${SITE_URL}/api/docs`,
        `${SITE_URL}/api/agent/health`,
      ],
      updatePolicy:
        "Use the public read-only surfaces for audits and review. Do not infer private data, secrets, account ownership, or current odds when a source timestamp is absent.",
      freshness:
        "Every dynamic result should be evaluated with its returned timestamp, source, and freshness metadata.",
      bettingSafety:
        "Analytics are informational only. ChalkPicks does not place wagers through public agent tools.",
    },
    stripe: getStripePublicStatus(),
  } as const;
}

export function getAgentHealth() {
  const stripe = getStripePublicStatus();
  return {
    status: "ok",
    service: "ChalkPicks Pro",
    canonicalWebsite: SITE_URL,
    generatedAt: new Date().toISOString(),
    readOnly: true,
    capabilities: {
      publicApiDocumentation: true,
      webMcp: true,
      stripeCheckout: stripe.checkout.configured,
      stripeWebhook: stripe.webhook.configured,
      entitlementSync: stripe.entitlementSync.databaseBacked,
    },
    protectedBoundaries: [
      "No public endpoint exposes API keys, Stripe secrets, bank details, or private customer records.",
      "Payment and account mutations require the authenticated website flow.",
      "Stripe webhooks require signature verification.",
    ],
  } as const;
}
