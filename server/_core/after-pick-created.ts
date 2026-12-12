/**
 * Shared post-insert hook: lock pick into immutable ledger.
 * Use after every successful picks table insert (scheduler + generateAI).
 */
import { commitPickRowToLedger, extractInsertId } from "./pick-ledger";

export type PickInsertShape = {
  id?: number;
  sportKey: string;
  homeTeam: string | null;
  awayTeam: string | null;
  recommendation: string | null;
  pickType?: string | null;
  odds?: number | null;
  confidenceScore?: number | null;
  edgeScore?: number | string | null;
  marketSource?: string | null;
  marketSnapshotAt?: string | null;
  marketSelection?: string | null;
  marketPoint?: number | null;
  pickDate?: string | null;
  gameStartAt?: string | Date | null;
  tier?: string | null;
};

/**
 * @param insertResult — raw drizzle/mysql insert result
 * @param fields — row fields used for hash (id filled from insert if missing)
 */
export async function afterPickCreated(
  insertResult: unknown,
  fields: PickInsertShape
): Promise<number | null> {
  const id =
    fields.id ??
    extractInsertId(insertResult) ??
    (insertResult as { insertId?: number })?.insertId ??
    null;

  if (id === null || id === undefined || !Number.isFinite(Number(id))) {
    console.warn("[afterPickCreated] no insertId — ledger skipped");
    return null;
  }

  const pickId = Number(id);
  const ledgerLock = await commitPickRowToLedger({
    id: pickId,
    sportKey: fields.sportKey,
    homeTeam: fields.homeTeam,
    awayTeam: fields.awayTeam,
    recommendation: fields.recommendation,
    pickType: fields.pickType,
    odds: fields.odds,
    confidenceScore: fields.confidenceScore,
    edgeScore: fields.edgeScore,
    marketSource: fields.marketSource,
    marketSnapshotAt: fields.marketSnapshotAt,
    marketSelection: fields.marketSelection,
    marketPoint: fields.marketPoint,
    pickDate: fields.pickDate,
    gameStartAt: fields.gameStartAt,
    tier: fields.tier,
  });
  if (!ledgerLock) {
    console.warn(`[afterPickCreated] pick ${pickId} was not published to the public ledger`);
    return null;
  }

  return pickId;
}
