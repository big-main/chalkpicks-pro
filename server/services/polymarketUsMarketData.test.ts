import { describe, expect, it } from "vitest";
import {
  calculateBookVwap,
  normalizePolymarketPrice,
} from "./polymarketUsMarketData";

describe("Polymarket US market-data normalization", () => {
  it("normalizes decimal-dollar and cents quote representations", () => {
    expect(normalizePolymarketPrice(0.42)).toBe(0.42);
    expect(normalizePolymarketPrice(42)).toBe(0.42);
    expect(normalizePolymarketPrice(101)).toBeNull();
    expect(normalizePolymarketPrice(null)).toBeNull();
  });

  it("calculates buy-YES VWAP from offer levels and respects available depth", () => {
    const levels = [
      { px: { value: 0.4 }, qty: "4" },
      { px: { value: 0.5 }, qty: "8" },
    ];
    expect(calculateBookVwap(levels, 10)).toEqual({
      price: 0.46,
      filledContracts: 10,
      complete: true,
    });
    expect(calculateBookVwap(levels, 20).complete).toBe(false);
  });

  it("calculates buy-NO cost as the complement of executable YES bids", () => {
    const bids = [
      { px: { value: 0.6 }, qty: "5" },
      { px: { value: 0.5 }, qty: "5" },
    ];
    expect(calculateBookVwap(bids, 10, true)).toEqual({
      price: 0.45,
      filledContracts: 10,
      complete: true,
    });
  });
});
