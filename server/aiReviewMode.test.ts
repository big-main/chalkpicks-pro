import { describe, expect, it } from "vitest";
import {
  AI_REVIEW_MODE_MAX_DURATION_MS,
  createReviewExpiry,
  isReviewGrantActive,
  sanitizeReviewPayload,
} from "./aiReviewMode";

describe("AI review mode guardrails", () => {
  const createdAt = new Date("2026-12-04T10:00:00.000Z");

  it("caps a grant at exactly 24 hours", () => {
    expect(createReviewExpiry(createdAt).getTime() - createdAt.getTime()).toBe(
      AI_REVIEW_MODE_MAX_DURATION_MS
    );
  });

  it("expires grants at the boundary and rejects revoked grants", () => {
    const grant = {
      createdAt,
      expiresAt: createReviewExpiry(createdAt),
      revokedAt: null,
    };
    expect(
      isReviewGrantActive(grant, new Date("2026-12-04T23:59:59.999Z"))
    ).toBe(true);
    expect(
      isReviewGrantActive(grant, new Date("2026-12-05T10:00:00.000Z"))
    ).toBe(false);
    expect(
      isReviewGrantActive({ ...grant, revokedAt: new Date() }, createdAt)
    ).toBe(false);
  });

  it("drops secrets and action-oriented fields at the agent boundary", () => {
    expect(
      sanitizeReviewPayload({
        domain: "research",
        values: { estimateStatus: "available" },
        auditId: "audit-1",
        password: "must-not-cross",
        stripeSecretKey: "must-not-cross",
        walletAddress: "must-not-cross",
        action: "place-bet",
      })
    ).toEqual({
      domain: "research",
      values: { estimateStatus: "available" },
      auditId: "audit-1",
    });
  });
});
