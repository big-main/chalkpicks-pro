import { describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import { resolveCheckoutOrigin, toCheckoutError } from "./routers/subscription";

describe("subscription checkout error handling", () => {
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
    expect(resolveCheckoutOrigin("https://www.chalkpicks.live")).toBe(
      "https://chalkpicks.pro"
    );
    expect(resolveCheckoutOrigin("https://evil.example")).toBe(
      "https://chalkpicks.pro"
    );
  });
});
