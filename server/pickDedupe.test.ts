import { describe, expect, it } from "vitest";
import { buildPickDedupeKey } from "./_core/pick-dedupe";

const base = {
  sportKey: "NBA",
  pickDate: "2026-12-10",
  homeTeam: "Los Angeles Lakers",
  awayTeam: "Boston Celtics",
  pickType: "moneyline",
  recommendation: "Lakers ML",
};

describe("buildPickDedupeKey", () => {
  it("normalizes case and whitespace for the same selection", () => {
    expect(buildPickDedupeKey(base)).toBe(
      buildPickDedupeKey({
        ...base,
        sportKey: " nba ",
        homeTeam: "LOS ANGELES   LAKERS",
        recommendation: "  Lakers   ML ",
      })
    );
  });

  it("keeps alternate lines, opposing sides, and separate events distinct", () => {
    const original = buildPickDedupeKey(base);
    expect(buildPickDedupeKey({ ...base, recommendation: "Lakers -3.5" })).not.toBe(original);
    expect(buildPickDedupeKey({ ...base, recommendation: "Celtics ML" })).not.toBe(original);
    expect(buildPickDedupeKey({ ...base, awayTeam: "New York Knicks" })).not.toBe(original);
    expect(buildPickDedupeKey({ ...base, pickType: "spread" })).not.toBe(original);
    expect(buildPickDedupeKey({ ...base, pickDate: "2026-12-11" })).not.toBe(original);
  });
});
