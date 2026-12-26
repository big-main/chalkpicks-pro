import { z } from "zod";
import { premiumProcedure, router } from "../_core/trpc";
import { getSignalFusionBoard } from "../services/signalFusion";

const markets = z
  .array(z.string().min(1).max(64))
  .min(1)
  .max(6)
  .default(["player_points", "player_rebounds", "player_assists"]);

export const signalFusionRouter = router({
  getBoard: premiumProcedure
    .input(
      z.object({
        sport: z.string().min(1).max(32).optional(),
        liveOnly: z.boolean().default(false),
        markets,
        limit: z.number().int().min(1).max(100).default(50),
      })
    )
    .query(({ input }) => getSignalFusionBoard(input)),
});
