import { and, desc, eq, getTableColumns, type SQL } from "drizzle-orm";
import { games, picks } from "../../drizzle/schema";

/** Columns confirmed readable on the live picks table. */
export const safePickColumns = {
  id: picks.id,
  sportKey: picks.sportKey,
  pickDate: picks.pickDate,
  pickType: picks.pickType,
  tier: picks.tier,
  homeTeam: picks.homeTeam,
  awayTeam: picks.awayTeam,
  recommendation: picks.recommendation,
  odds: picks.odds,
  confidenceScore: picks.confidenceScore,
  edgeScore: picks.edgeScore,
  result: picks.result,
  isActive: picks.isActive,
  isFeatured: picks.isFeatured,
  createdAt: picks.createdAt,
};

/** Original picks columns, excluding fields added by later migrations. */
export const legacyPickColumns = {
  ...safePickColumns,
  gameId: picks.gameId,
  aiAnalysis: picks.aiAnalysis,
  keyFactors: picks.keyFactors,
  updatedAt: picks.updatedAt,
};

export type PickRow = {
  id: number;
  sportKey: string;
  pickDate: string;
  pickType: string;
  tier: string;
  homeTeam: string | null;
  awayTeam: string | null;
  recommendation: string;
  odds: number | null;
  confidenceScore: number;
  edgeScore: string | number | null;
  result: string;
  isActive: boolean;
  isFeatured: boolean;
  createdAt: Date | string;
  gameId?: number | null;
  aiAnalysis?: string | null;
  keyFactors?: unknown;
  updatedAt?: Date | string;
  dedupeKey?: string | null;
  twitterResultPosted?: boolean;
  gameTime?: Date | string | null;
};

type Db = {
  select: (...args: any[]) => any;
};

export function isUnknownColumnError(error: unknown): boolean {
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    const err = current as {
      code?: string;
      errno?: number;
      message?: string;
      cause?: unknown;
    };
    if (err.code === "ER_BAD_FIELD_ERROR" || err.errno === 1054) return true;
    if (
      typeof err.message === "string" &&
      /unknown column/i.test(err.message)
    ) {
      return true;
    }
    current = err.cause;
  }
  return false;
}

function logPickQueryFallback(scope: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(
    `[picks] ${scope} failed, retrying with a narrower column set:`,
    message
  );
}

async function withPickColumnFallback<T>(
  scope: string,
  attempts: Array<() => Promise<T>>
): Promise<T> {
  let lastError: unknown;
  for (const attempt of attempts) {
    try {
      return await attempt();
    } catch (error) {
      lastError = error;
      if (!isUnknownColumnError(error)) throw error;
      logPickQueryFallback(scope, error);
    }
  }
  throw lastError;
}

export async function selectPickById(db: Db, id: number): Promise<PickRow[]> {
  return withPickColumnFallback(`byId ${id}`, [
    () => db.select().from(picks).where(eq(picks.id, id)).limit(1),
    () =>
      db.select(legacyPickColumns).from(picks).where(eq(picks.id, id)).limit(1),
    () =>
      db.select(safePickColumns).from(picks).where(eq(picks.id, id)).limit(1),
  ]);
}

export async function selectPickList(
  db: Db,
  conditions: SQL[],
  limit: number,
  offset: number
): Promise<PickRow[]> {
  const where = and(...conditions);
  const order = [
    desc(picks.isFeatured),
    desc(picks.edgeScore),
    desc(picks.confidenceScore),
  ] as const;

  return withPickColumnFallback("list", [
    () =>
      db
        .select({
          ...getTableColumns(picks),
          gameTime: games.gameTime,
        })
        .from(picks)
        .leftJoin(games, eq(picks.gameId, games.id))
        .where(where)
        .orderBy(...order)
        .limit(limit)
        .offset(offset),
    () =>
      db
        .select({
          ...legacyPickColumns,
          gameTime: games.gameTime,
        })
        .from(picks)
        .leftJoin(games, eq(picks.gameId, games.id))
        .where(where)
        .orderBy(...order)
        .limit(limit)
        .offset(offset),
    () =>
      db
        .select(legacyPickColumns)
        .from(picks)
        .where(where)
        .orderBy(...order)
        .limit(limit)
        .offset(offset),
    () =>
      db
        .select(safePickColumns)
        .from(picks)
        .where(where)
        .orderBy(...order)
        .limit(limit)
        .offset(offset),
  ]);
}

export async function selectLatestActivePickDate(
  db: Db
): Promise<string | null> {
  const [row] = await db
    .select({ pickDate: picks.pickDate })
    .from(picks)
    .where(eq(picks.isActive, true))
    .orderBy(desc(picks.pickDate))
    .limit(1);
  return row?.pickDate ?? null;
}
