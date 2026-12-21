import { describe, expect, it } from "vitest";
import {
  calculateEV,
  calculateHold,
  decimalToAmerican,
  devig,
  impliedToAmerican,
  impliedToDecimal,
  kellyFraction,
  recommendedBetSize,
  checkArbitrage,
} from "./oddsMath";

describe("odds math input validation", () => {
  it("rejects non-finite or invalid decimal odds", () => {
    for (const value of [1, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => decimalToAmerican(value)).toThrow();
    }
  });

  it("rejects non-finite or out-of-range probabilities", () => {
    for (const value of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      -0.1,
      1.1,
      0,
      1,
    ]) {
      expect(() => impliedToAmerican(value)).toThrow();
      expect(() => impliedToDecimal(value)).toThrow();
    }
    expect(() => calculateEV(Number.NaN, -110)).toThrow();
    expect(() => calculateEV(1.1, -110)).toThrow();
  });

  it("requires at least two outcomes to devig or calculate hold", () => {
    expect(() => devig([])).toThrow();
    expect(() => devig([-110])).toThrow();
    expect(() => calculateHold([])).toThrow();
    expect(() => calculateHold([-110])).toThrow();
  });

  it("rejects invalid Kelly inputs and bankroll limits", () => {
    expect(() => kellyFraction(Number.NaN, -110)).toThrow();
    expect(() => kellyFraction(0.55, -110, 1.5)).toThrow();
    expect(() => recommendedBetSize(0.55, -110, -100)).toThrow();
    expect(() => recommendedBetSize(0.55, -110, 100, 0.25, 1.1)).toThrow();
  });

  it("rejects invalid arbitrage stakes", () => {
    expect(() =>
      checkArbitrage({ book: "A", odds: 120 }, { book: "B", odds: 120 }, 0)
    ).toThrow();
  });

  it("preserves valid calculations", () => {
    expect(decimalToAmerican(2.5)).toBe(150);
    expect(devig([-110, -110])).toHaveLength(2);
    expect(calculateHold([-110, -110])).toBeCloseTo(4.7619, 3);
    expect(calculateEV(0.55, -110)).toBeGreaterThan(0);
    expect(kellyFraction(0.55, -110)).toBeGreaterThan(0);
  });
});
