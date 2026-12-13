import { z } from "zod";
import { premiumProcedure, router } from "../_core/trpc";
import { DEFAULT_LIVE_MARKETS } from "../services/liveStatsCoordinator";
import { evaluateLiveProps } from "../services/livePropScanner";
import { getLiveStatsRuntime } from "../services/liveStatsRuntime";
import { recordLiveCoordinatorTelemetry } from "../services/cockroachSidecarTelemetry";

const markets = z
  .array(
    z.enum([
      "player_points",
      "player_rebounds",
      "player_assists",
      "player_threes",
      "player_steals",
      "player_blocks",
    ])
  )
  .min(1)
  .max(6)
  .default([...DEFAULT_LIVE_MARKETS] as [
    "player_points",
    "player_rebounds",
    "player_assists",
  ]);

export const livePropsRouter = router({
  scan: premiumProcedure
    .input(
      z.object({
        force: z.boolean().optional().default(false),
        markets,
        limit: z.number().int().min(1).max(100).default(50),
      })
    )
    .query(async ({ input }) => {
      const runtime = getLiveStatsRuntime();
      const result = await runtime.scan(input.force, input.markets);
      void recordLiveCoordinatorTelemetry(runtime.getStatus());
      const evaluations = evaluateLiveProps({
        games: result.games,
        props: result.props,
      }).slice(0, input.limit);
      return {
        retrievedAt: result.retrievedAt,
        games: result.games,
        props: result.props,
        evaluations,
        excludedEventIds: result.excludedEventIds,
        diagnostics: result.diagnostics,
        coordinator: runtime.getStatus(),
        readOnly: true,
        disclaimer:
          "Read-only analytics. No wagers are placed and provider credentials remain server-side.",
      };
    }),
});
