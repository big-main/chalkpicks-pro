import { describe, expect, it } from "vitest";
import { projectFirstHalfScore } from "../shared/oddsMath";

describe("first-half score heuristic", () => {
  it("averages each team’s first-half scoring with its opponent’s allowed points", () => {
    const projection = projectFirstHalfScore({
      teamAScoredFirstHalf: 54,
      teamBAllowedFirstHalf: 50,
      teamBScoredFirstHalf: 52,
      teamAAllowedFirstHalf: 48,
    });

    expect(projection.teamABaseline).toBe(52);
    expect(projection.teamBBaseline).toBe(50);
    expect(projection.teamAProjection).toBe(52);
    expect(projection.teamBProjection).toBe(50);
    expect(projection.combinedProjection).toBe(102);
    expect(projection.method).toBe(
      "first-half-scored-plus-opponent-allowed-mean"
    );
  });

  it("applies only explicit non-negative adjustments", () => {
    const projection = projectFirstHalfScore({
      teamAScoredFirstHalf: 54,
      teamBAllowedFirstHalf: 50,
      teamBScoredFirstHalf: 52,
      teamAAllowedFirstHalf: 48,
      teamAAdjustment: 1.5,
      teamBAdjustment: 0.5,
    });

    expect(projection.teamAProjection).toBe(53.5);
    expect(projection.teamBProjection).toBe(50.5);
    expect(projection.combinedProjection).toBe(104);
  });

  it("rejects negative or non-finite inputs", () => {
    expect(() =>
      projectFirstHalfScore({
        teamAScoredFirstHalf: -1,
        teamBAllowedFirstHalf: 50,
        teamBScoredFirstHalf: 52,
        teamAAllowedFirstHalf: 48,
      })
    ).toThrow();
    expect(() =>
      projectFirstHalfScore({
        teamAScoredFirstHalf: Number.NaN,
        teamBAllowedFirstHalf: 50,
        teamBScoredFirstHalf: 52,
        teamAAllowedFirstHalf: 48,
      })
    ).toThrow();
  });
});
