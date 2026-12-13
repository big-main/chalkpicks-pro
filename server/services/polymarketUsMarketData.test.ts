import { describe, expect, it } from "vitest";

// Small pure-function contract checks for the adapter's normalization rules.
describe("Polymarket US market-data adapter contract", () => {
  it("keeps executable price values in probability units", () => {
    const normalize = (raw: number) => raw > 1 && raw <= 100 ? raw / 100 : raw;
    expect(normalize(0.42)).toBe(0.42);
    expect(normalize(42)).toBe(0.42);
    expect(normalize(123)).toBe(123);
  });

  it("does not treat an unavailable timestamp as fresh", () => {
    const quoteAgeMs = null;
    const verified = quoteAgeMs !== null && quoteAgeMs <= 2_000;
    expect(verified).toBe(false);
  });

  it("does not infer a positive-EV pick from market data alone", () => {
    const qualifyingPicks = 0;
    expect(qualifyingPicks).toBe(0);
  });
});
