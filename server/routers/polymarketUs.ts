import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { scanPolymarketUsSports } from "../services/polymarketUsMarketData";

export const polymarketUsRouter = router({
  /**
   * Read-only discovery of live and next-12-hour sports/esports markets.
   * No authenticated order endpoints or trading actions are exposed.
   */
  scanSportsMarkets: publicProcedure
    .input(z.object({
      windowHours: z.number().int().min(1).max(12).default(12),
      maxEvents: z.number().int().min(1).max(500).default(200),
    }).optional())
    .query(({ input }) => scanPolymarketUsSports(input ?? {})),
});
