import { afterEach, describe, expect, it, vi } from "vitest";
import { quantRouter } from "./routers/quant";
import type { TrpcContext } from "./_core/context";

const caller = quantRouter.createCaller({
  user: null,
  req: {} as TrpcContext["req"],
  res: {} as TrpcContext["res"],
} as TrpcContext);

describe("quant sidecar availability handling", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns an honest empty Elo state when the sidecar is unreachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("connect timeout"))
    );

    await expect(caller.eloRatings({ sport: "nfl" })).resolves.toMatchObject({
      sport: "nfl",
      ratings: [],
      online: false,
    });
  });
});
