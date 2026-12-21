import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { aiReviewAudit, aiReviewGrants } from "../../drizzle/schema";
import {
  AI_REVIEW_MODE_MAX_DURATION_MS,
  createReviewExpiry,
  getReviewRejectionOutcome,
  isReviewGrantActive,
} from "../aiReviewMode";

const scopeSchema = z.enum([
  "research_library",
  "synthetic_analytics",
  "sanitized_analytics",
]);

export const aiReviewRouter = router({
  create: adminProcedure
    .input(
      z.object({
        subjectUserId: z.number().int().positive().optional(),
        reason: z.string().trim().min(5).max(500),
        dataClass: z.enum(["synthetic", "sanitized"]).default("synthetic"),
        scopes: z
          .array(scopeSchema)
          .min(1)
          .max(3)
          .default(["research_library"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database unavailable",
        });
      const createdAt = new Date();
      const grantId = crypto.randomUUID();
      await db.insert(aiReviewGrants).values({
        grantId,
        subjectUserId: input.subjectUserId,
        issuedBy: ctx.user.id,
        reason: input.reason,
        dataClass: input.dataClass,
        scopesJson: JSON.stringify(input.scopes),
        createdAt,
        expiresAt: createReviewExpiry(createdAt),
      });
      return {
        grantId,
        expiresAt: createReviewExpiry(createdAt),
        maxDurationMs: AI_REVIEW_MODE_MAX_DURATION_MS,
        dataClass: input.dataClass,
        scopes: input.scopes,
      };
    }),

  revoke: adminProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database unavailable",
        });
      await db
        .update(aiReviewGrants)
        .set({ revokedAt: new Date(), revokedBy: ctx.user.id })
        .where(
          and(eq(aiReviewGrants.id, input.id), isNull(aiReviewGrants.revokedAt))
        );
      return { success: true };
    }),

  list: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db)
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Database unavailable",
      });
    return db
      .select({
        id: aiReviewGrants.id,
        grantId: aiReviewGrants.grantId,
        subjectUserId: aiReviewGrants.subjectUserId,
        reason: aiReviewGrants.reason,
        dataClass: aiReviewGrants.dataClass,
        scopesJson: aiReviewGrants.scopesJson,
        createdAt: aiReviewGrants.createdAt,
        expiresAt: aiReviewGrants.expiresAt,
        revokedAt: aiReviewGrants.revokedAt,
        lastUsedAt: aiReviewGrants.lastUsedAt,
        useCount: aiReviewGrants.useCount,
      })
      .from(aiReviewGrants)
      .orderBy(desc(aiReviewGrants.createdAt))
      .limit(100);
  }),

  status: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return { active: false, reason: "Database unavailable" as const };
    const grants = await db
      .select()
      .from(aiReviewGrants)
      .where(eq(aiReviewGrants.subjectUserId, ctx.user.id))
      .orderBy(desc(aiReviewGrants.createdAt))
      .limit(10);
    const active = grants.find(grant => isReviewGrantActive(grant));
    if (!active) {
      const rejected = grants
        .map(grant => ({ grant, outcome: getReviewRejectionOutcome(grant) }))
        .find(entry => entry.outcome !== null);
      if (rejected?.outcome) {
        await db.insert(aiReviewAudit).values({
          grantId: rejected.grant.id,
          actorUserId: ctx.user.id,
          procedure: "aiReview.status",
          dataClass: rejected.grant.dataClass,
          outcome: rejected.outcome,
          redacted: true,
        });
        return {
          active: false,
          reason:
            rejected.outcome === "revoked"
              ? ("Review grant revoked" as const)
              : ("Review grant expired" as const),
        };
      }
      return { active: false, reason: "No active review grant" as const };
    }
    await db
      .update(aiReviewGrants)
      .set({
        lastUsedAt: new Date(),
        useCount: sql`${aiReviewGrants.useCount} + 1`,
      })
      .where(eq(aiReviewGrants.id, active.id));
    await db.insert(aiReviewAudit).values({
      grantId: active.id,
      actorUserId: ctx.user.id,
      procedure: "aiReview.status",
      dataClass: active.dataClass,
      outcome: "allowed",
      redacted: true,
    });
    return {
      active: true,
      grantId: active.grantId,
      expiresAt: active.expiresAt,
      dataClass: active.dataClass,
      scopes: JSON.parse(active.scopesJson) as string[],
      readOnly: true,
    };
  }),
});
