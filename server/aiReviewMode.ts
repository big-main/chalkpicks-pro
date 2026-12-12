export const AI_REVIEW_MODE_MAX_DURATION_MS = 24 * 60 * 60 * 1000;

export type ReviewGrant = {
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
};

/**
 * Review mode is deliberately independent from subscription and admin access.
 * Callers must still enforce this predicate on every request; a client timer is
 * never a security boundary.
 */
export function isReviewGrantActive(
  grant: ReviewGrant,
  now = new Date()
): boolean {
  const duration = grant.expiresAt.getTime() - grant.createdAt.getTime();
  return (
    grant.revokedAt === null &&
    duration > 0 &&
    duration <= AI_REVIEW_MODE_MAX_DURATION_MS &&
    now.getTime() >= grant.createdAt.getTime() &&
    now.getTime() < grant.expiresAt.getTime()
  );
}

export function createReviewExpiry(createdAt = new Date()): Date {
  return new Date(createdAt.getTime() + AI_REVIEW_MODE_MAX_DURATION_MS);
}

export function getReviewRejectionOutcome(
  grant: ReviewGrant,
  now = new Date()
): "expired" | "revoked" | null {
  if (grant.revokedAt !== null) return "revoked";
  return grant.expiresAt.getTime() <= now.getTime() ? "expired" : null;
}

/** Only safe, non-secret fields may cross the agent boundary. */
export function sanitizeReviewPayload(
  payload: Record<string, unknown>
): Record<string, unknown> {
  const allowed = new Set([
    "domain",
    "entityKey",
    "generatedAt",
    "dataAsOf",
    "sourceAgeSeconds",
    "source",
    "modelVersion",
    "verificationStatus",
    "estimateStatus",
    "assumptions",
    "values",
    "auditId",
  ]);
  return Object.fromEntries(
    Object.entries(payload).filter(([key]) => allowed.has(key))
  );
}
