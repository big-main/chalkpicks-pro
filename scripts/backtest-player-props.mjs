#!/usr/bin/env node
/**
 * Leakage-aware evaluator for immutable, pregame player-prop forecasts.
 *
 * Input is JSONL: one fully settled prediction per line. This tool does not
 * train a model; it evaluates predictions that were persisted before tipoff.
 * Usage: node scripts/backtest-player-props.mjs <settled-predictions.jsonl>
 */
import fs from "node:fs";

const input = process.argv[2];
if (!input) {
  console.error("Usage: node scripts/backtest-player-props.mjs <settled-predictions.jsonl>");
  process.exit(2);
}

const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const REQUIRED = [
  "prediction_key", "predicted_at", "feature_cutoff_at", "event_start_at",
  "settled_at", "selection", "p_over", "p_under", "p_push", "outcome",
];

function fail(message) {
  throw new Error(message);
}
function timestamp(value, field, rowNumber) {
  if (typeof value !== "string" || !ISO_WITH_ZONE.test(value)) {
    fail(`Row ${rowNumber}: ${field} must be ISO-8601 with an explicit timezone`);
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) fail(`Row ${rowNumber}: invalid ${field}`);
  return parsed;
}
function validateRow(row, index) {
  const n = index + 1;
  if (!row || typeof row !== "object" || Array.isArray(row)) fail(`Row ${n}: expected an object`);
  for (const field of REQUIRED) {
    if (row[field] === undefined || row[field] === null) fail(`Row ${n}: missing ${field}`);
  }
  const predicted = timestamp(row.predicted_at, "predicted_at", n);
  const cutoff = timestamp(row.feature_cutoff_at, "feature_cutoff_at", n);
  const start = timestamp(row.event_start_at, "event_start_at", n);
  const settled = timestamp(row.settled_at, "settled_at", n);
  if (cutoff > predicted || predicted >= start || settled < start) {
    fail(`Row ${n}: invalid chronology (feature cutoff ≤ prediction < event start ≤ settlement)`);
  }
  const probabilities = [row.p_over, row.p_under, row.p_push];
  if (probabilities.some(p => typeof p !== "number" || !Number.isFinite(p) || p < 0 || p > 1)) {
    fail(`Row ${n}: probabilities must be numeric values in [0, 1]`);
  }
  if (Math.abs(probabilities.reduce((sum, p) => sum + p, 0) - 1) > 1e-7) {
    fail(`Row ${n}: p_over + p_under + p_push must equal 1`);
  }
  if (!["over", "under"].includes(row.selection)) fail(`Row ${n}: selection must be over or under`);
  if (!["over", "under", "push", "void"].includes(row.outcome)) fail(`Row ${n}: unsupported outcome`);
  if (row.outcome !== "push" && row.outcome !== "void" && row.p_push >= 1) {
    fail(`Row ${n}: non-push outcome cannot have p_push = 1`);
  }
  if (row.offered_american_odds !== undefined && row.offered_american_odds !== null) {
    const odds = row.offered_american_odds;
    if (typeof odds !== "number" || !Number.isInteger(odds) || Math.abs(odds) < 100) {
      fail(`Row ${n}: offered_american_odds must be an integer American price with |odds| ≥ 100`);
    }
  }
  if (typeof row.prediction_key !== "string" || row.prediction_key.trim() === "") {
    fail(`Row ${n}: prediction_key must be a non-empty string`);
  }
  return { ...row, __predicted: predicted };
}

const raw = fs.readFileSync(input, "utf8");
const rows = raw.split(/\r?\n/).filter(line => line.trim() !== "").map((line, i) => {
  try { return JSON.parse(line); }
  catch { fail(`Invalid JSON on line ${i + 1}`); }
}).map(validateRow);

const keys = new Set();
for (const row of rows) {
  if (keys.has(row.prediction_key)) fail(`Duplicate prediction_key: ${row.prediction_key}`);
  keys.add(row.prediction_key);
}
rows.sort((a, b) => a.__predicted - b.__predicted);

function americanToDecimal(odds) {
  return odds > 0 ? 1 + odds / 100 : 1 + 100 / Math.abs(odds);
}
function score(sample) {
  let brier = 0, logLoss = 0, wins = 0, losses = 0, pushes = 0, voids = 0;
  let profit = 0, priced = 0;
  const epsilon = 1e-12;

  for (const row of sample) {
    if (row.outcome === "void") { voids++; continue; }
    if (row.outcome === "push") { pushes++; continue; }

    // Condition on a non-push result because pushes are excluded from binary scoring.
    const selected = row.selection === "over" ? row.p_over : row.p_under;
    const nonPushMass = 1 - row.p_push;
    const p = selected / nonPushMass;
    const won = row.outcome === row.selection;
    const y = won ? 1 : 0;
    brier += (p - y) ** 2;
    logLoss -= y * Math.log(Math.max(epsilon, p))
      + (1 - y) * Math.log(Math.max(epsilon, 1 - p));
    if (won) wins++; else losses++;

    if (row.offered_american_odds !== undefined && row.offered_american_odds !== null) {
      const decimal = americanToDecimal(row.offered_american_odds);
      profit += won ? decimal - 1 : -1;
      priced++;
    }
  }

  const graded = wins + losses;
  return {
    records: sample.length,
    graded,
    wins,
    losses,
    pushes,
    voids,
    hit_rate: graded ? wins / graded : null,
    brier_score: graded ? brier / graded : null,
    log_loss: graded ? logLoss / graded : null,
    priced_records: priced,
    flat_1u_roi: priced ? profit / priced : null,
  };
}

const warmupRecords = Math.floor(rows.length * 0.5);
const outOfSample = rows.slice(warmupRecords);
const folds = [];
if (outOfSample.length) {
  const foldSize = Math.ceil(outOfSample.length / 5);
  for (let offset = 0; offset < outOfSample.length; offset += foldSize) {
    const fold = outOfSample.slice(offset, offset + foldSize);
    folds.push({
      fold: folds.length + 1,
      from: fold[0].predicted_at,
      to: fold.at(-1).predicted_at,
      ...score(fold),
    });
  }
}

const output = {
  status: outOfSample.length ? "EVALUATED_PRECOMPUTED_PREDICTIONS" : "INSUFFICIENT_OUT_OF_SAMPLE_ROWS",
  methodology: "Chronological holdout: earliest 50% is warmup; remaining records are split into up to five ordered evaluation folds. No model fitting or refitting occurs.",
  total_records: rows.length,
  warmup_records: warmupRecords,
  out_of_sample: score(outOfSample),
  folds,
  limitations: [
    "This evaluates forecasts persisted before event start; it does not train or refit a model.",
    "Brier score and log loss condition on non-push outcomes; pushes and voids are excluded.",
    "ROI uses only valid recorded American prices; missing prices are excluded, never imputed.",
    "A true retrained walk-forward requires fitting inside each fold using only earlier records and point-in-time features.",
    "No result should be interpreted as evidence of future performance.",
  ],
};
console.log(JSON.stringify(output, null, 2));
