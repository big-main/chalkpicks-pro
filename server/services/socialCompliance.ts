const FORBIDDEN_CLAIMS = [
  /\bguaranteed?\b/i,
  /\bcan['’]?t lose\b/i,
  /\bcannot lose\b/i,
  /\bsure thing\b/i,
  /\b(lock|locked)\b/i,
  /\bno[- ]risk\b/i,
  /\bguaranteed profit\b/i,
  /\bfree money\b/i,
];

export const SOCIAL_DISCLAIMER =
  "For entertainment and general informational purposes only—not a wagering recommendation. Odds and availability can change. Verify the current market and bet responsibly.";

export interface SocialDraft {
  platform: "reddit" | "twitter" | "discord" | "instagram";
  content: string;
  hashtags: string[];
  cta: string;
}

export function containsForbiddenSocialClaim(text: string): boolean {
  return FORBIDDEN_CLAIMS.some(pattern => pattern.test(text));
}

export function normalizeHashtags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  return [
    ...new Set(
      tags
        .filter((tag): tag is string => typeof tag === "string")
        .map(tag => tag.trim().replace(/^#+/, ""))
        .filter(Boolean)
    ),
  ].slice(0, 10);
}

export function sanitizeSocialDrafts(value: unknown): SocialDraft[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set<SocialDraft["platform"]>([
    "reddit",
    "twitter",
    "discord",
    "instagram",
  ]);

  return value.flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const draft = item as Record<string, unknown>;
    const platform = draft.platform;
    const content =
      typeof draft.content === "string" ? draft.content.trim() : "";
    const cta = typeof draft.cta === "string" ? draft.cta.trim() : "";
    if (!allowed.has(platform as SocialDraft["platform"]) || !content)
      return [];
    const combined = `${content}\n${cta}`;
    if (containsForbiddenSocialClaim(combined)) return [];
    return [
      {
        platform: platform as SocialDraft["platform"],
        content: content.includes("bet responsibly")
          ? content
          : `${content}\n\n${SOCIAL_DISCLAIMER}`,
        hashtags: normalizeHashtags(draft.hashtags),
        cta,
      },
    ];
  });
}

export function buildReviewOnlySocialPayload(input: {
  posts: SocialDraft[];
  sport: string;
  date: string;
  pick: string;
  confidence: number | null;
}) {
  return {
    schemaVersion: 1,
    status: "pending_review" as const,
    requiresApproval: true,
    publish: false,
    account: "@chalkpicks.pro",
    visualDirection: {
      background: "dark charcoal/black",
      accents: ["electric neon green", "gold"],
      typography: "bold white condensed sans-serif",
      composition: "cinematic sports analytics dashboard",
      formats: ["1:1", "9:16"],
    },
    compliance: {
      disclaimer: SOCIAL_DISCLAIMER,
      maxHashtags: 10,
      noGuaranteedClaims: true,
      noWagerExecution: true,
      duplicateWindowHours: 48,
    },
    posts: input.posts,
    sport: input.sport,
    date: input.date,
    pick: input.pick,
    confidence: input.confidence,
  };
}
