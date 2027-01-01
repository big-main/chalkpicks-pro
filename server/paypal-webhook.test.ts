import { createServer } from "node:http";
import express from "express";
import { describe, expect, it } from "vitest";
import { registerPayPalWebhook } from "./paypal-webhook";

async function withPayPalApp(
  run: (baseUrl: string) => Promise<void>
): Promise<void> {
  const app = express();
  registerPayPalWebhook(app);
  const server = createServer(app);
  await new Promise<void>(resolve => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Failed to bind PayPal webhook test server");
  }
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close(err => (err ? reject(err) : resolve()));
    });
  }
}

describe("PayPal webhook retirement", () => {
  it("rejects unsigned PayPal webhook posts with 410", async () => {
    await withPayPalApp(async baseUrl => {
      const response = await fetch(`${baseUrl}/api/paypal/webhook`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          event_type: "BILLING.SUBSCRIPTION.CREATED",
          resource: {
            id: "I-FAKE",
            subscriber: { email_address: "attacker@example.com" },
          },
        }),
      });
      expect(response.status).toBe(410);
      await expect(response.json()).resolves.toEqual({
        error: "PayPal billing is retired. Use Stripe checkout.",
      });
    });
  });
});
