import { afterEach, describe, expect, it } from "vitest";
import { getAgentHealth, getAgentManifest } from "./agentManifest";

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

describe("public AI-agent manifest", () => {
  it("advertises the canonical read-only discovery surface", () => {
    delete process.env.CHALKPICKS_STRIPE_SECRET_KEY;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;

    const manifest = getAgentManifest();

    expect(manifest.canonicalWebsite).toBe("https://chalkpicks.live");
    expect(manifest.discovery.openapi).toBe(
      "https://chalkpicks.live/openapi.json"
    );
    expect(manifest.discovery.webMcp.tools).toContain("chalkpicks_get_picks");
    expect(manifest.discovery.webMcp.tools).toContain(
      "chalkpicks_calculate_parlay"
    );
    expect(manifest.stripe.safety.secretMaterialExposed).toBe(false);
    expect(manifest.stripe.safety.bankDetailsExposed).toBe(false);
    expect(JSON.stringify(manifest)).not.toContain("sk_live_");
    expect(JSON.stringify(manifest)).not.toContain("whsec_");
  });

  it("reports capability health without enabling unauthenticated writes", () => {
    process.env.CHALKPICKS_STRIPE_SECRET_KEY = "sk_live_public-test-marker";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_public-test-marker";

    const health = getAgentHealth();

    expect(health.status).toBe("ok");
    expect(health.readOnly).toBe(true);
    expect(health.capabilities.stripeCheckout).toBe(true);
    expect(health.capabilities.stripeWebhook).toBe(true);
    expect(health.protectedBoundaries.join(" ")).toContain(
      "No public endpoint exposes API keys"
    );
    expect(JSON.stringify(health)).not.toContain("public-test-marker");
  });
});
