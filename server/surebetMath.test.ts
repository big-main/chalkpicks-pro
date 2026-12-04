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

  it("rejects a high-vig three-way market with asymmetric bookmaker margins", () => {
    const result = calculateMultiwayArbitrage([
      { book: "Favorite book", odds: 1.72, format: "decimal" },
      { book: "Draw book", odds: 3.35, format: "decimal" },
      { book: "Underdog book", odds: 5.1, format: "decimal" },
    ], 1_000);

    expect(result.isArbitrage).toBe(false);
    expect(result.impliedProbability).toBeGreaterThan(1);
    expect(result.guaranteedProfit).toBeLessThan(0);
    expect(result.legs.reduce((sum, leg) => sum + leg.stake, 0)).toBeCloseTo(1_000, 9);
  });

  it("allocates an asymmetric three-way arbitrage to equal payout", () => {
    const result = calculateMultiwayArbitrage([
      { book: "Book A", odds: 4.6, format: "decimal" },
      { book: "Book B", odds: 4.25, format: "decimal" },
      { book: "Book C", odds: 2.35, format: "decimal" },
    ], 1_000);

    expect(result.isArbitrage).toBe(true);
    expect(result.profitPercent).toBeGreaterThan(0);
    expect(result.guaranteedProfit).toBeGreaterThan(0);
    expect(result.legs.reduce((sum, leg) => sum + leg.stake, 0)).toBeCloseTo(1_000, 9);

    const payouts = result.legs.map(leg => leg.stake * leg.decimalOdds);
    expect(payouts[0]).toBeCloseTo(payouts[1], 9);
    expect(payouts[1]).toBeCloseTo(payouts[2], 9);
    expect(payouts[0]).toBeCloseTo(result.guaranteedPayout, 9);
  });

  it("handles near-threshold three-way pricing without rounding into a false edge", () => {
    const noArbitrage = calculateMultiwayArbitrage([
      { book: "A", odds: 2.01, format: "decimal" },
      { book: "B", odds: 3.01, format: "decimal" },
      { book: "C", odds: 5.5, format: "decimal" },
    ]);
    const arbitrage = calculateMultiwayArbitrage([
      { book: "A", odds: 2.01, format: "decimal" },
      { book: "B", odds: 3.01, format: "decimal" },
      { book: "C", odds: 6.01, format: "decimal" },
    ]);

    expect(noArbitrage.impliedProbability).toBeGreaterThan(1);
    expect(noArbitrage.isArbitrage).toBe(false);
    expect(arbitrage.impliedProbability).toBeLessThan(1);
    expect(arbitrage.isArbitrage).toBe(true);
  });

  it("supports mixed American and decimal legs in a three-way market", () => {
    const result = calculateMultiwayArbitrage([
      { book: "American book", odds: 350 },
      { book: "Decimal book", odds: 4.5, format: "decimal" },
      { book: "Favorite book", odds: -110 },
    ]);

    expect(result.isArbitrage).toBe(true);
    expect(result.legs[0].decimalOdds).toBeCloseTo(4.5, 9);
    expect(result.legs[2].decimalOdds).toBeCloseTo(1.909090909, 9);
  });

  it("rejects malformed three-way markets and unsafe bankrolls", () => {
    expect(() => calculateMultiwayArbitrage([{ book: "Only book", odds: 2 }])).toThrow();
    expect(() => calculateMultiwayArbitrage([
      { book: "A", odds: 2, format: "decimal" },
      { book: "B", odds: 3, format: "decimal" },
    ], 0)).toThrow();
    expect(() => calculateMultiwayArbitrage([
      { book: "A", odds: 1, format: "decimal" },
      { book: "B", odds: 3, format: "decimal" },
    ])).toThrow();
    expect(() => calculateMultiwayArbitrage([
      { book: "A", odds: 0 },
      { book: "B", odds: 3, format: "decimal" },
    ])).toThrow();
  });
});
