import { describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import {
  PLANS,
  resolveCheckoutOrigin,
  toCheckoutError,
} from "./routers/subscription";

describe("subscription checkout error handling", () => {
  it("uses the verified live recurring price IDs for every plan", () => {
    expect(PLANS.daily.priceId).toBe("price_1TyE4dJXlShpHPhg9dzcCcI3");
    expect(PLANS.monthly.priceId).toBe("price_1TyE4dJXlShpHPhgkvMuFmfz");
    expect(PLANS.yearly.priceId).toBe("price_1TyE4dJXlShpHPhg8rAyn1VZ");
  });

  it("keeps public plan labels and recurring prices aligned", () => {
    expect(PLANS.daily).toMatchObject({
      name: "Basic",
      amountCents: 999,
      interval: "month",
    });
    expect(PLANS.monthly).toMatchObject({
      name: "Pro",
      amountCents: 1999,
      interval: "month",
    });
    expect(PLANS.yearly).toMatchObject({
      name: "Elite",
      amountCents: 5999,
      interval: "year",
      savings: "Save $179.89/year vs monthly Pro billing",
    });
  });

  it("preserves expected tRPC errors for the client", () => {
    const error = new TRPCError({
      code: "BAD_REQUEST",
      message: "This promotion code is not available for checkout.",
    });

    expect(toCheckoutError(error)).toBe(error);
  });

  it("redacts provider details from unexpected checkout failures", () => {
    const error = toCheckoutError(
      new Error("No such price: price_secret_example")
    );

    expect(error).toBeInstanceOf(TRPCError);
    expect(error.code).toBe("INTERNAL_SERVER_ERROR");
    expect(error.message).toBe(
      "We could not start secure checkout. Please try again shortly."
    );
    expect(error.message).not.toContain("price_secret_example");
  });

  it("keeps checkout return URLs on the canonical domain", () => {
    expect(resolveCheckoutOrigin("https://legacy.example")).toBe(
      "https://chalkpicks.live"
    );
    expect(resolveCheckoutOrigin("https://evil.example")).toBe(
      "https://chalkpicks.live"
    );
  });
});
