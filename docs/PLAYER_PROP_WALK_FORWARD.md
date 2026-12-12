# Player-prop point-in-time ledger and evaluation

## Purpose

ChalkPicks needs an immutable record of what the model and market knew **before an event began**. Mutable display rows and current player statistics cannot reconstruct a historically honest forecast. This ledger separates market observations, model predictions, and official grading.

## Architecture

1. **Market observations — `prop_market_snapshots`**  
   Append every permitted quote with provider identity, bookmaker, player/market/period, line, side, American price, source update time, ingestion time, event start, jurisdiction, verification state, and a payload fingerprint. Keep provider time distinct from ingestion time.
2. **Pregame predictions — `prop_prediction_records`**  
   Persist the forecast before event start. Store model version, feature cutoff, prediction timestamp, event start, full probability mass (`p_over`, `p_under`, `p_push`), selected price, linked quote snapshot, canonical feature payload, and SHA-256.
3. **Settlements — `prop_settlements`**  
   Record the actual result, grading source, grading-rules version, and settlement timestamp. A correction is a new row referencing the prior settlement; never rewrite the original evidence.
4. **Evaluation**  
   Export one joined, settled prediction per JSONL row and run:
   `node scripts/backtest-player-props.mjs path/to/settled-predictions.jsonl`

## Data contract

Required JSONL fields:

- `prediction_key`
- `predicted_at`, `feature_cutoff_at`, `event_start_at`, `settled_at` (ISO-8601 with explicit timezone)
- `selection` (`over` or `under`)
- `p_over`, `p_under`, `p_push` (numeric probability mass summing to 1)
- `outcome` (`over`, `under`, `push`, or `void`)

Optional: `offered_american_odds` as an integer American price with absolute value at least 100. Invalid or absent prices are never inferred.

Chronology must satisfy:

`feature_cutoff_at ≤ predicted_at < event_start_at ≤ settled_at`

Prediction keys must be unique. The evaluator rejects malformed timestamps, missing fields, invalid probability mass, invalid odds, duplicate keys, and impossible chronology.

## Evaluation methodology

The evaluator sorts records by prediction time, reserves the earliest 50% as a warmup period, then evaluates the remaining records in up to five chronological folds. It reports sample counts, hit rate, Brier score, log loss, priced-record count, and flat one-unit ROI when valid offered prices exist.

Brier score and log loss condition on a non-push outcome; pushes and voids are excluded from binary scoring and counted separately. ROI excludes records without a valid recorded price. No odds, missing outcomes, or feature values are imputed.

**Scope limitation:** this is a chronological holdout evaluator for forecasts that already exist. It does not train or refit a model inside each fold, and it must not be marketed as a fully retrained walk-forward backtest. A genuine model walk-forward requires a reproducible point-in-time feature store and model-fitting loop that trains only on prior events, then predicts the next time block without leakage.

## Production ingestion controls

- Use only licensed/permitted provider endpoints and comply with retention, attribution, and display terms.
- Preserve source timestamps and ingestion timestamps separately.
- Store a raw-payload fingerprint; retain raw payloads only when provider terms permit.
- Do not backfill later injury status, lineup news, closing prices, or post-event statistics into earlier feature snapshots.
- Normalize player IDs, event IDs, market definitions, periods, overtime rules, and settlement rules before joining records.
- Treat provider corrections as new evidence with lineage; do not silently overwrite prior values.
- Mark unresolved or unverified records explicitly and exclude them from graded performance.
- Keep the workflow analytics-only. It does not place wagers or connect sportsbook accounts.

## Migration and release

The migration is `drizzle/0030_player_prop_walk_forward.sql`, registered as migration 30 in the Drizzle journal. The typed definitions live in `drizzle/schema.ts`.

Review generated SQL and schema parity, run repository CI, verify the target MySQL database and backup, then apply through the approved Drizzle/MySQL release process. **Do not run the migration against production from an unverified environment.** This project uses MySQL + Drizzle; do not target the empty Supabase project.


## Snapshot ingestion CLI

The repository includes a provider-neutral ingestion boundary:

`DATABASE_URL=<approved MySQL URL> pnpm props:ingest <normalized-quotes.jsonl>`

The input must be normalized JSONL, one quote per line, with:

```json
{
  "provider": "provider-name",
  "provider_record_id": "source-quote-id",
  "event_id": "canonical-event-id",
  "sport_key": "NBA",
  "player_id": "canonical-player-id",
  "player_name": "Player Name",
  "market_key": "points_assists",
  "period_key": "full_game",
  "line_value": 11.5,
  "side": "over",
  "american_odds": -110,
  "bookmaker": "book-name",
  "jurisdiction": "US",
  "source_updated_at": "2026-12-12T17:00:00Z",
  "fetched_at": "2026-12-12T17:00:05Z",
  "event_start_at": "2026-12-12T19:00:00Z",
  "verification_status": "unverified",
  "raw_payload": {}
}
```

The example is a **schema illustration only**, not a real quote. Do not ingest it as data. Provider-specific adapters must map only fields actually returned by a licensed feed and preserve its source timestamps. The CLI validates chronology, sport, side, and American price, fingerprints payloads, inserts snapshots transactionally, and avoids exact duplicate snapshots. Unverified quotes are retained for audit but are not executable prices.

The CLI intentionally does not embed provider credentials or assume a provider response schema. A provider adapter and its licensed API access must be configured separately before automated polling can begin. Use a restricted database identity with insert/select rights on the ledger tables; do not expose `DATABASE_URL` to browser code or commit secrets.
