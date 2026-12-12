import { afterEach, describe, expect, it } from "vitest";
import { getStripePublicStatus } from "./stripePublicStatus";

const originalSecret = process.env.CHALKPICKS_STRIPE_SECRET_KEY;
const originalFallbackSecret = process.env.STRIPE_SECRET_KEY;
const originalWebhook = process.env.STRIPE_WEBHOOK_SECRET;

afterEach(() => {
  if (originalSecret === undefined)
    delete process.env.CHALKPICKS_STRIPE_SECRET_KEY;
  else process.env.CHALKPICKS_STRIPE_SECRET_KEY = originalSecret;
  if (originalFallbackSecret === undefined)
    delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = originalFallbackSecret;
  if (originalWebhook === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
  else process.env.STRIPE_WEBHOOK_SECRET = originalWebhook;
});

describe("public Stripe capability status", () => {
  it("reports the configured live checkout and webhook capabilities", () => {
    process.env.CHALKPICKS_STRIPE_SECRET_KEY = "sk_live_test-marker";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test-marker";

    const status = getStripePublicStatus();

    expect(status.provider).toBe("Stripe");
    expect(status.mode).toBe("live");
    expect(status.checkout.configured).toBe(true);
    expect(status.webhook.configured).toBe(true);
    expect(status.webhook.signatureVerification).toBe(true);
    expect(status.checkout.supportedPlans).toHaveLength(3);
    expect(status.safety.secretMaterialExposed).toBe(false);
    expect(status.safety.bankDetailsExposed).toBe(false);
    expect(JSON.stringify(status)).not.toContain("sk_live_test-marker");
    expect(JSON.stringify(status)).not.toContain("whsec_test-marker");
  });

  it("fails closed in the public capability report when payment secrets are absent", () => {
    delete process.env.CHALKPICKS_STRIPE_SECRET_KEY;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;

    const status = getStripePublicStatus();

    expect(status.mode).toBe("not_configured");
    expect(status.checkout.configured).toBe(false);
    expect(status.webhook.configured).toBe(false);
    expect(status.entitlementSync.databaseBacked).toBe(true);
  });
});
