import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = (file: string) =>
  readFileSync(resolve(process.cwd(), file), "utf8");

describe("quant sidecar configuration", () => {
  it("supports an optional Railway service URL without a retired VM fallback", () => {
    const quant = source("server/routers/quant.ts");
    const backtest = source("server/routers/backtest.ts");
    const env = source("server/_core/env.ts");

    expect(env).toContain("RAILWAY_QUANT_SERVICE_URL");
    expect(env).toContain("QUANT_SIDECAR_URL");
    expect(env).toContain("QUANT_SIDECAR_TOKEN");
    expect(quant).toContain("ENV.quantSidecarToken");
    expect(backtest).toContain("ENV.quantSidecarToken");
    expect(quant).not.toContain("35.237.81.82:8091");
    expect(backtest).not.toContain("35.237.81.82:8091");
  });

  it("keeps the sidecar optional instead of fabricating results", () => {
    const quant = source("server/routers/quant.ts");
    expect(quant).toContain(
      'throw new Error("Quant sidecar URL is not configured")'
    );
    expect(quant).toContain("online: false");
  });

  it("documents the token as an optional server-only environment value", () => {
    const template = source(".env.example");
    expect(template).toContain("QUANT_SIDECAR_TOKEN=");
    expect(template).toContain("Authorization: Bearer");
  });
});
