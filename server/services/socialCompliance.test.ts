import { describe, expect, it } from "vitest";
import {
  buildReviewOnlySocialPayload,
  containsForbiddenSocialClaim,
  sanitizeSocialDrafts,
} from "./socialCompliance";

describe("social compliance", () => {
  it("rejects guaranteed or no-risk language", () => {
    expect(containsForbiddenSocialClaim("This is a guaranteed winner")).toBe(
      true
    );
    expect(
      containsForbiddenSocialClaim("A data snapshot with uncertainty")
    ).toBe(false);
  });

  it("drops unsafe drafts and adds the disclaimer to safe drafts", () => {
    const drafts = sanitizeSocialDrafts([
      {
        platform: "instagram",
        content: "Guaranteed lock",
        hashtags: [],
        cta: "",
      },
      {
        platform: "instagram",
        content: "Current market snapshot",
        hashtags: ["#nba", "#nba"],
        cta: "",
      },
    ]);
    expect(drafts).toHaveLength(1);
    expect(drafts[0].content).toContain("bet responsibly");
    expect(drafts[0].hashtags).toEqual(["nba"]);
  });

  it("caps hashtags at ten and requires review-only delivery", () => {
    const payload = buildReviewOnlySocialPayload({
      posts: [],
      sport: "basketball_nba",
      date: "2026-12-12",
      pick: "Away at Home",
      confidence: 64,
    });
    expect(payload.account).toBe("@chalkpicks.pro");
    expect(payload.publish).toBe(false);
    expect(payload.requiresApproval).toBe(true);
    expect(payload.compliance.maxHashtags).toBe(10);
  });
});
