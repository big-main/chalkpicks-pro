import { describe, expect, it } from "vitest";
import { calculateCalibration } from "./calibration.js";

describe("offline simulation calibration", () => {
  it("computes Brier, log loss, projection errors, reliability and CLV", () => {
    const result = calculateCalibration([
      { predictedProbability: 0.8, actualOutcome: 1, predictedValue: 12, actualValue: 13, market: "kills", platform: "book", openingNoVigProbability: 0.5, closingNoVigProbability: 0.55 },
      { predictedProbability: 0.2, actualOutcome: 0, predictedValue: 9, actualValue: 8, market: "kills", platform: "book", openingNoVigProbability: 0.5, closingNoVigProbability: 0.45 },
      { predictedProbability: 0.6, actualOutcome: 1, predictedValue: 7, actualValue: 9, market: "assists", platform: "dfs" },
      { predictedProbability: 0.4, actualOutcome: 0, predictedValue: 6, actualValue: 5, market: "assists", platform: "dfs" },
    ], 5);
    expect(result.sampleCount).toBe(4);
    expect(result.scoredCount).toBe(4);
    expect(result.brierScore).toBeCloseTo(0.10, 10);
    expect(result.mae).toBe(1.25);
    expect(result.rmse).toBeCloseTo(Math.sqrt(1.75), 10);
    expect(result.meanClvPct).toBeCloseTo(0, 10);
    expect(result.groups["market:kills"].count).toBe(2);
    expect(result.reliability.reduce((n, b) => n + b.count, 0)).toBe(4);
  });

  it("excludes pushes and voids from binary scoring", () => {
    const result = calculateCalibration([
      { predictedProbability: 0.7, actualOutcome: 1 },
      { predictedProbability: 0.4, actualOutcome: "push" },
      { predictedProbability: 0.3, actualOutcome: "void" },
    ]);
    expect(result.sampleCount).toBe(3);
    expect(result.scoredCount).toBe(1);
    expect(result.brierScore).toBeCloseTo(0.09, 10);
  });

  it("rejects invalid probabilities and bin counts", () => {
    expect(() => calculateCalibration([{ predictedProbability: 1.2, actualOutcome: 1 }])).toThrow(/probability/i);
    expect(() => calculateCalibration([{ predictedProbability: 0.5, actualOutcome: 1 }], 1)).toThrow(/binCount/i);
  });
});
