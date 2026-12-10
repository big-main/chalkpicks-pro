import { createHash } from "crypto";

export type PickDedupeInput = {
  sportKey: string;
  pickDate: string;
  homeTeam: string | null;
  awayTeam: string | null;
  pickType: string;
  recommendation: string;
};

function normalize(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase().replace(/\\s+/g, " ");
}

/** Stable identity for a published selection, independent of odds/book source. */
export function buildPickDedupeKey(pick: PickDedupeInput): string {
  const parts = [
    pick.sportKey,
    pick.pickDate,
    pick.homeTeam ?? "",
    pick.awayTeam ?? "",
    pick.pickType,
    pick.recommendation,
  ].map(normalize);
  return createHash("sha256").update(JSON.stringify(parts), "utf8").digest("hex");
}
