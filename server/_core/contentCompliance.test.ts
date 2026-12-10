import { describe, expect, it } from "vitest";
import { ensureResponsibleGamingDisclosure, hasResponsibleGamingDisclosure } from "./contentCompliance";

describe("responsible-gaming publication disclosure", () => {
  it("appends the complete disclosure when any required element is missing", () => {
    const result = ensureResponsibleGamingDisclosure("## Analysis\nEvidence-based analysis.");
    expect(hasResponsibleGamingDisclosure(result)).toBe(true);
    expect(result).toContain("21+");
    expect(result).toContain("not a sportsbook");
    expect(result).toContain("1-800-GAMBLER");
  });

  it("does not duplicate an already-complete disclosure", () => {
    const source = "## Analysis\n\n21+ only. Not a sportsbook. Call 1-800-GAMBLER.";
    expect(ensureResponsibleGamingDisclosure(source)).toBe(source);
  });

  it("rejects incomplete disclosure", () => {
    expect(hasResponsibleGamingDisclosure("21+ only. Call 1-800-GAMBLER.")).toBe(false);
  });
});
