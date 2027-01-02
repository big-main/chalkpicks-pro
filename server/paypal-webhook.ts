import express, { Express } from "express";

/**
 * PayPal is retired as a web billing provider. Stripe is the sole web checkout.
 * Keep the route mounted so leftover callers get a deterministic rejection
 * instead of an unsigned handler that previously accepted any JSON payload.
 */
export function registerPayPalWebhook(app: Express) {
  app.post(
    "/api/paypal/webhook",
    express.raw({ type: "application/json" }),
    (_req, res) => {
      console.warn("[PayPal Webhook] Rejected retired PayPal webhook delivery");
      res.status(410).json({
        error: "PayPal billing is retired. Use Stripe checkout.",
      });
    }
  );
}
