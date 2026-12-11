# Player-prop point-in-time ledger and walk-forward evaluation

## Why this exists
The current `player_props` table stores a display recommendation and a mutable result, but it does not preserve the quote and feature state available when the recommendation was made. Those rows alone cannot support a leakage-safe historical backtest.

## Data flow
1. Persist every permitted bookmaker quote as an append-only `prop_market_snapshots` row. Preserve provider update time and ingestion time separately.
2. Persist every pregame forecast in `prop_prediction_records`. `predicted_at` and `feature_cutoff_at` must both be earlier than `event_start_at`. Store model version, selected price, line, probability mass including pushes, and a canonical feature JSON plus SHA-256.
3. Persist official/stat-provider grading as append-only `prop_settlements` rows. Corrections are new rows with `correction_of_id`; do not rewrite the original settlement.
4. Export joined, settled predictions to JSONL and run `node scripts/backtest-player-props.mjs <file>`.

## JSONL contract
One object per prediction. Required keys: `prediction_key`, `predicted_at`, `event_start_at`, `settled_at`, `selection` (over/under), `p_over`, `p_under`, `p_push`, and `outcome` (over/under/push/void). Optional: `offered_american_odds`. All timestamps must be ISO-8601 with timezone. Probabilities must sum to 1. Prediction timestamp must precede game start; settlement must not precede game start. Duplicate prediction keys are rejected.

## Evaluation behavior
The evaluator sorts chronologically, reserves the earliest half as a warmup period, and reports up to five ordered out-of-sample folds. It calculates Brier score, log loss, hit rate and flat one-unit ROI only when a recorded American price exists. Pushes and voids are excluded from binary probability scoring; pushes and voids are separately counted. It refuses duplicate keys, malformed probabilities, and impossible chronology.

**Important:** this first evaluator assesses already-persisted pregame predictions; it does not train or refit a model. Do not describe its output as a fully retrained walk-forward model backtest. A true retraining loop must fit on earlier data inside each fold, then predict the next fold using only features available before each event.

## Data integrity / compliance
- Never fabricate missing odds, injuries, lineups, feature values, predictions or settlements.
- Never backfill a later injury status or closing line into an earlier feature snapshot.
- Respect each provider's licensing, retention and display terms. Keep raw payloads only where permitted; a SHA-256 fingerprint can be stored instead.
- Do not combine different settlement rules, periods, player identities or market definitions.
- Do not use mutable current `player_props.result` as historical truth without a timestamped source and grading rules.
- Keep this workflow read-only: it does not place wagers or connect sportsbook accounts.

## Migration
`0008_player_prop_walk_forward.sql` adds the append-only quote, prediction and settlement tables to the existing MySQL data layer. Review and apply it through the project's approved Drizzle/MySQL migration process after verifying the target database and backup. Do not apply it to Supabase: repository architecture specifies MySQL + Drizzle.
