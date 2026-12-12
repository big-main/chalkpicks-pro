import { router, proProcedure, publicProcedure } from "../_core/trpc";
import { z } from "zod";
import {
  generatePickAnalysis,
  generateBettingInsights,
  analyzeSteamMove,
  calculateExpectedValue,
} from "../services/aiService";

export function providerErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "request_failed";
  const details = error as Record<string, unknown>;
  return (
    [details.status, details.code, details.type]
      .filter(value => typeof value === "string" || typeof value === "number")
      .join(":") || "request_failed"
  );
}

export const aiPicksRouter = router({
  /**
   * Generate AI-powered pick analysis
   * Pro tier only
   */
  generatePick: proProcedure
    .input(
      z.object({
        sport: z.string().trim().min(1).max(40),
        matchup: z.string().trim().min(1).max(160),
        pickType: z.enum(["moneyline", "spread", "over_under", "player_prop"]),
        odds: z.number().finite().refine(value => value !== 0, "Odds must be non-zero"),
        reasoning: z.string().max(4000).optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const analysis = await generatePickAnalysis(input);
        return {
          success: true,
          data: analysis,
        };
      } catch (error: unknown) {
        console.error("Error generating pick", providerErrorCode(error));
        return {
          success: false,
          error: "Failed to generate pick",
        };
      }
    }),

  /**
   * Get betting insights for a given context
   * Pro tier only
   */
  getInsights: proProcedure
    .input(
      z.object({
        context: z.string(),
      })
    )
    .query(async ({ input }) => {
      try {
        const insights = await generateBettingInsights(input.context);
        return {
          success: true,
          insights,
        };
      } catch (error: unknown) {
        console.error("Error generating insights", providerErrorCode(error));
        return {
          success: false,
          error: "Failed to generate insights",
        };
      }
    }),

  /**
   * Analyze steam moves (sharp money movement)
   * Pro tier only
   */
  analyzeSteam: proProcedure
    .input(
      z.object({
        sport: z.string(),
        matchup: z.string(),
        lineMovement: z.string(),
      })
    )
    .query(async ({ input }) => {
      try {
        const analysis = await analyzeSteamMove(
          input.sport,
          input.matchup,
          input.lineMovement
        );
        return {
          success: true,
          data: analysis,
        };
      } catch (error: unknown) {
        console.error("Error analyzing steam", providerErrorCode(error));
        return {
          success: false,
          error: "Failed to analyze steam move",
        };
      }
    }),

  /**
   * Calculate expected value with AI recommendation
   * Public access (free users can learn about EV)
   */
  calculateEV: publicProcedure
    .input(
      z.object({
        odds: z.number().finite().refine(value => value !== 0, "Odds must be non-zero"),
        winProbability: z.number().finite().min(0).max(1),
        analysis: z.string().optional(),
      })
    )
    .query(async ({ input }) => {
      try {
        const result = await calculateExpectedValue(
          input.odds,
          input.winProbability,
          input.analysis
        );
        return {
          success: true,
          data: result,
        };
      } catch (error: unknown) {
        console.error("Error calculating EV", providerErrorCode(error));
        return {
          success: false,
          error: "Failed to calculate EV",
        };
      }
    }),
});
