#!/usr/bin/env node
/**
 * Ingest normalized, permissioned player-prop quote snapshots into MySQL.
 *
 * Input is JSONL emitted by an approved provider adapter. This boundary keeps
 * provider-specific schemas and credentials out of the canonical ledger.
 * Usage: DATABASE_URL=... node scripts/ingest-prop-snapshots.mjs quotes.jsonl
 */
import fs from "node:fs";
import crypto from "node:crypto";
import mysql from "mysql2/promise";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/ingest-prop-snapshots.mjs <normalized-quotes.jsonl>");
  process.exit(2);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required; no database connection attempted.");
  process.exit(2);
}

const required = [
  "provider", "event_id", "sport_key", "player_id", "player_name",
  "market_key", "line_value", "side", "american_odds", "bookmaker",
  "fetched_at", "event_start_at",
];
const dateFields = ["fetched_at", "event_start_at"];
const allowedSides = new Set(["over", "under"]);

function parseDate(value, field, rowNumber) {
  if (typeof value !== "string" || !/(Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw new Error(`Row ${rowNumber}: ${field} must include an explicit timezone`);
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error(`Row ${rowNumber}: invalid ${field}`);
  return date;
}
function validate(row, rowNumber) {
  if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error(`Row ${rowNumber}: expected object`);
  for (const key of required) {
    if (row[key] === undefined || row[key] === null || row[key] === "") {
      throw new Error(`Row ${rowNumber}: missing ${key}`);
    }
  }
  for (const key of dateFields) row[`__${key}`] = parseDate(row[key], key, rowNumber);
  if (!["NBA", "NFL", "NHL", "MLB", "CS2"].includes(String(row.sport_key).toUpperCase())) {
    throw new Error(`Row ${rowNumber}: unsupported sport_key`);
  }
  if (!allowedSides.has(String(row.side).toLowerCase())) throw new Error(`Row ${rowNumber}: side must be over or under`);
  if (!Number.isFinite(Number(row.line_value))) throw new Error(`Row ${rowNumber}: line_value must be numeric`);
  const odds = Number(row.american_odds);
  if (!Number.isInteger(odds) || Math.abs(odds) < 100) throw new Error(`Row ${rowNumber}: invalid American odds`);
  if (row.__fetched_at >= row.__event_start_at) throw new Error(`Row ${rowNumber}: quote must be captured before event start`);
  if (row.verification_status && !["verified", "unverified", "rejected"].includes(row.verification_status)) {
    throw new Error(`Row ${rowNumber}: invalid verification_status`);
  }
  return row;
}

const lines = fs.readFileSync(file, "utf8").split(/\r?\n/).filter(line => line.trim());
const rows = lines.map((line, index) => {
  let row;
  try { row = JSON.parse(line); } catch { throw new Error(`Invalid JSON on line ${index + 1}`); }
  return validate(row, index + 1);
});
if (!rows.length) {
  console.log(JSON.stringify({ status: "NO_INPUT", inserted: 0, duplicates: 0 }));
  process.exit(0);
}

const connection = await mysql.createConnection(process.env.DATABASE_URL);
let inserted = 0;
let duplicates = 0;
try {
  await connection.beginTransaction();
  for (const row of rows) {
    const payload = row.raw_payload ?? row;
    const fingerprint = crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
    const [result] = await connection.execute(
      `INSERT INTO prop_market_snapshots
        (provider, provider_record_id, event_id, sport_key, player_id, player_name,
         market_key, period_key, line_value, side, american_odds, bookmaker,
         jurisdiction, source_updated_at, fetched_at, event_start_at,
         raw_payload_sha256, verification_status)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM prop_market_snapshots
         WHERE provider = ? AND provider_record_id <=> ? AND event_id = ?
           AND player_id = ? AND market_key = ? AND line_value = ?
           AND side = ? AND bookmaker = ? AND fetched_at = ?
           AND raw_payload_sha256 = ?
       )`,
      [
        row.provider, row.provider_record_id ?? null, row.event_id, String(row.sport_key).toUpperCase(),
        row.player_id, row.player_name, row.market_key, row.period_key ?? "full_game",
        Number(row.line_value), String(row.side).toLowerCase(), Number(row.american_odds),
        row.bookmaker, row.jurisdiction ?? null, row.source_updated_at ? new Date(row.source_updated_at) : null,
        row.__fetched_at, row.__event_start_at, fingerprint, row.verification_status ?? "unverified",
        row.provider, row.provider_record_id ?? null, row.event_id, row.player_id, row.market_key,
        Number(row.line_value), String(row.side).toLowerCase(), row.bookmaker, row.__fetched_at, fingerprint,
      ]
    );
    if (result.affectedRows === 1) inserted++; else duplicates++;
  }
  await connection.commit();
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  await connection.end();
}

console.log(JSON.stringify({
  status: "INGESTED",
  received: rows.length,
  inserted,
  duplicates,
  verified: rows.filter(row => row.verification_status === "verified").length,
  unverified: rows.filter(row => !row.verification_status || row.verification_status === "unverified").length,
  note: "Unverified quotes are retained for audit but must not be priced as executable markets.",
}, null, 2));
