import { describe, expect, it } from "vitest";
import {
  calculateMultiwayArbitrage,
  fractionalOddsToDecimal,
  hongKongToDecimal,
  indonesianToDecimal,
  malaysianToDecimal,
  probabilityPercentToDecimal,
} from "@shared/oddsMath";

describe("surebet-compatible odds conversions", () => {
  it("converts fractional and percentage probability odds", () => {
    expect(fractionalOddsToDecimal(3, 1)).toBe(4);
    expect(fractionalOddsToDecimal(1, 2)).toBe(1.5);
    expect(probabilityPercentToDecimal(40)).toBe(2.5);
  });

  it("converts Malaysian, Hong Kong, and Indonesian odds", () => {
    expect(malaysianToDecimal(0.8)).toBeCloseTo(1.8, 6);
    expect(malaysianToDecimal(-0.8)).toBeCloseTo(2.25, 6);
    expect(hongKongToDecimal(0.8)).toBeCloseTo(1.8, 6);
    expect(indonesianToDecimal(0.8)).toBeCloseTo(1.8, 6);
    expect(indonesianToDecimal(-1.25)).toBeCloseTo(1.8, 6);
  });

  it("rejects invalid conversion inputs", () => {
    expect(() => fractionalOddsToDecimal(1, 0)).toThrow();
    expect(() => probabilityPercentToDecimal(0)).toThrow();
    expect(() => probabilityPercentToDecimal(101)).toThrow();
    expect(() => malaysianToDecimal(-1)).toThrow();
    expect(() => hongKongToDecimal(-0.1)).toThrow();
    expect(() => indonesianToDecimal(0)).toThrow();
  });
});

describe("multi-way arbitrage", () => {
  it("sizes a two-way arbitrage to equal payout", () => {
    const result = calculateMultiwayArbitrage([
      { book: "Book A", odds: 150 },
      { book: "Book B", odds: -105 },
    ]);
    expect(result.isArbitrage).toBe(true);
    expect(result.guaranteedProfit).toBeGreaterThan(0);
    expect(result.legs[0].stake + result.legs[1].stake).toBeCloseTo(100, 9);
    expect(result.legs[0].stake * result.legs[0].decimalOdds).toBeCloseTo(
      result.legs[1].stake * result.legs[1].decimalOdds,
      9
    );
  });

  it("supports a three-way market and rejects a normal no-arbitrage market", () => {
    const arb = calculateMultiwayArbitrage([
      { book: "A", odds: 3.5, format: "decimal" },
      { book: "B", odds: 3.5, format: "decimal" },
      { book: "C", odds: 3.5, format: "decimal" },
    ]);
    expect(arb.isArbitrage).toBe(true);
    expect(arb.legs).toHaveLength(3);

    const noArb = calculateMultiwayArbitrage([
      { book: "A", odds: -110 },
      { book: "B", odds: -110 },
    ]);
    expect(noArb.isArbitrage).toBe(false);
    expect(noArb.guaranteedProfit).toBeLessThan(0);
  });
});
