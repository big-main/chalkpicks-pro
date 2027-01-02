import { z } from "zod";
import { premiumProcedure, router } from "../_core/trpc";
import { simulationWorkerRunner } from "../simulation/runner";

const playerSchema = z.object({
  playerId: z.string().min(1).max(100),
  teamId: z.string().min(1).max(100),
  mean: z.number().min(0).max(1000),
  dispersionK: z.number().positive().nullable(),
  paceLoading: z.number().min(0).max(2).optional(),
});
const propSchema = z.object({
  propId: z.string().min(1).max(120),
  playerId: z.string().min(1).max(100),
  market: z.enum(["count", "kills", "headshots", "assists", "deaths", "points", "rebounds", "threes", "shots", "saves", "strikeouts", "fantasy_pts"]),
  line: z.number().min(0),
  side: z.enum(["over", "under"]),
  decimalOdds: z.number().gt(1).nullable().optional(),
  mean: z.number().min(0).max(1000).optional(),
  dispersionK: z.number().positive().nullable().optional(),
  scopeKey: z.string().max(80).optional(),
});
const mapSchema = z.object({
  mapNumber: z.number().int().min(1).max(5),
  mapName: z.string().min(1).max(60),
  startingCtTeam: z.union([z.literal(0), z.literal(1)]).nullable(),
  team0CtRoundWinProb: z.number().gt(0).lt(1),
  team0TRoundWinProb: z.number().gt(0).lt(1),
  team0CtPistolWinProb: z.number().gt(0).lt(1).optional(),
  team0TPistolWinProb: z.number().gt(0).lt(1).optional(),
  pistolConversionLogitBoost: z.number().min(-2).max(2).optional(),
  mapSkillVolatility: z.number().min(0).max(1).optional(),
});
const slipSchema = z.object({
  slipId: z.string().min(1).max(120),
  platform: z.string().min(1).max(80),
  propIds: z.array(z.string().min(1)).min(1).max(12),
  offeredMultiplier: z.number().min(0).max(10000),
  payoutTableByActiveAndHits: z.record(z.string(), z.number().min(0)).optional(),
  pushMode: z.enum(["refund_single", "tier_drop", "loss"]).optional(),
});

export const simulationRouter = router({
  run: premiumProcedure
    .input(z.object({
      requestId: z.string().min(1).max(120),
      sport: z.enum(["cs2", "nba", "nfl", "nhl", "mlb", "ncaab", "ncaaf"]),
      trials: z.number().int().min(100).max(20_000).default(10_000),
      seed: z.number().int().optional(),
      players: z.array(playerSchema).min(1).max(60),
      props: z.array(propSchema).min(1).max(60),
      slips: z.array(slipSchema).max(30).default([]),
      cs2Maps: z.array(mapSchema).min(1).max(5).optional(),
      gamePaceVolatility: z.number().min(0).max(0.5).optional(),
    }))
    .mutation(async ({ input }) => {
      return simulationWorkerRunner.run(input);
    }),
});
