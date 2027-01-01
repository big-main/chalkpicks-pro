/**
 * Closing Line Job — records CLV only when a comparable market quote is observed
 * near the exact scheduled event start. Missing quotes are left null; no neutral
 * or synthetic close is written.
 */
import { sql } from "drizzle-orm";
import { getDb } from "../db";
import { estimateClvFromAmericanOdds } from "../_core/clv-skill";
import { fetchOdds } from "./dataService";
import { isNil, stringifyPrimitive } from "@shared/utils";

function normalizeTeam(value: unknown): string {
  return stringifyPrimitive(value)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function parsePayload(value: unknown): Record<string, any> {
  try {
    return typeof value === "string"
      ? JSON.parse(value)
      : ((value as Record<string, any>) ?? {});
  } catch {
    return {};
  }
}

export async function runClosingLineJob(): Promise<{ updated: number }> {
  const db = await getDb();
  if (!db) return { updated: 0 };

  let updated = 0;
  const eventsBySport = new Map<string, Promise<any[]>>();
  const getEvents = (sportKey: string) => {
    if (!eventsBySport.has(sportKey))
      eventsBySport.set(sportKey, fetchOdds(sportKey));
    return eventsBySport.get(sportKey)!;
  };

  try {
    const raw = await db.execute(sql`
      SELECT id, pickId, sportKey, homeTeam, awayTeam, recommendation,
             gameStartAt, payloadJson
      FROM pick_ledger
      WHERE isPublic = 1
        AND clvValue IS NULL
        AND gameStartAt BETWEEN DATE_SUB(NOW(), INTERVAL 10 MINUTE)
                            AND DATE_ADD(NOW(), INTERVAL 10 MINUTE)
      ORDER BY gameStartAt ASC
      LIMIT 100
    `);
    const rows = Array.isArray((raw as any)[0])
      ? (raw as any)[0]
      : Array.isArray(raw)
        ? (raw as any)
        : [];

    for (const row of rows) {
      try {
        const payload = parsePayload(row.payloadJson);
        const oddsAtLock = Number(payload.oddsAtLock);
        const pickType = stringifyPrimitive(payload.pickType);
        const selection = stringifyPrimitive(payload.marketSelection);
        const marketPoint = isNil(payload.marketPoint)
          ? null
          : Number(payload.marketPoint);
        const marketSource = stringifyPrimitive(payload.marketSource);
        const gameStartAt = new Date(row.gameStartAt).getTime();
        if (
          !Number.isFinite(oddsAtLock) ||
          oddsAtLock === 0 ||
          !pickType ||
          !selection ||
          !Number.isFinite(gameStartAt)
        )
          continue;

        const marketKey =
          pickType === "moneyline"
            ? "h2h"
            : pickType === "spread"
              ? "spreads"
              : pickType === "over_under"
                ? "totals"
                : null;
        if (!marketKey) continue;

        const events = await getEvents(stringifyPrimitive(row.sportKey));
        const event = events.find(candidate => {
          const homeMatches =
            normalizeTeam(candidate.homeTeam) === normalizeTeam(row.homeTeam);
          const awayMatches =
            normalizeTeam(candidate.awayTeam) === normalizeTeam(row.awayTeam);
          const swappedMatches =
            normalizeTeam(candidate.homeTeam) === normalizeTeam(row.awayTeam) &&
            normalizeTeam(candidate.awayTeam) === normalizeTeam(row.homeTeam);
          const startMatches =
            Math.abs(
              new Date(candidate.commenceTime).getTime() - gameStartAt
            ) <=
            10 * 60 * 1000;
          return (
            ((homeMatches && awayMatches) || swappedMatches) && startMatches
          );
        });
        if (!event?.bookmakers?.length) continue;

        if (!marketSource) continue;
        const sourceBook = event.bookmakers.find((book: any) => {
          const title = normalizeTeam(book.title ?? book.key);
          const target = normalizeTeam(marketSource);
          return (
            title === target || title.includes(target) || target.includes(title)
          );
        });
        if (!sourceBook) continue;
        const market = sourceBook.markets?.find(
          (candidate: any) => candidate.key === marketKey
        );
        const outcome = market?.outcomes?.find(
          (candidate: any) =>
            normalizeTeam(candidate.name) === normalizeTeam(selection) &&
            (isNil(marketPoint)
              ? isNil(candidate.point)
              : Number(candidate.point) === marketPoint)
        );
        const closingOdds = Number(outcome?.price);
        if (!outcome || !Number.isFinite(closingOdds) || closingOdds === 0)
          continue;

        const clv = estimateClvFromAmericanOdds(oddsAtLock, closingOdds);
        await db.execute(sql`
          UPDATE pick_ledger
          SET closingLine = ${closingOdds},
              clvValue = ${clv},
              updatedAt = CURRENT_TIMESTAMP
          WHERE id = ${row.id} AND clvValue IS NULL
        `);
        updated++;
      } catch (err) {
        console.warn(
          "[ClosingLine] row failed:",
          row?.pickId,
          (err as Error)?.message ?? err
        );
      }
    }
  } catch (err) {
    console.warn("[ClosingLine] job failed:", (err as Error)?.message ?? err);
  }

  console.warn(`[ClosingLine] recorded ${updated} observed closing quotes`);
  return { updated };
}
