# Hierarchical Monte Carlo Simulation

## Current implementation

The simulation endpoint is `simulation.run` and is premium-authenticated. It runs in one lazy Node worker with a 96 MB old-generation heap cap, a 16 MB young-generation cap, a 20-second timeout, and a bounded queue of 20 pending requests. The worker is built as a separate artifact at `dist/simulation/worker.js`; it is not expected to be emitted inside the main server bundle.

Supported sports: CS2, NBA, NFL, NHL, MLB, NCAAB and NCAAF.

For NBA/NFL/NHL/MLB/college sports, the sport-specific projection layer supplies a player mean and dispersion for the requested market/scope. The simulation adds a mean-preserving shared game-environment shock and samples Gamma-Poisson (negative-binomial) outcomes. Alternate lines sharing player + market + scopeKey reuse the same sampled outcome. Different markets require their own `mean` / `dispersionK` overrides. This is a common count-distribution layer, not a replacement for sport-specific minutes, snaps, usage, plate appearances, goalie workload, or lineup models.

For CS2, `cs2Maps` runs MR12 regulation and MR3 overtime map-level simulations and returns round-volume / map-win summaries. The player prop count sampler still consumes projection means supplied by the upstream CS2 player model; the current first pass does not yet derive player kills, assists, headshots and deaths from the realized CT/T round counts or simulate BO3/BO5 map appearance. Do not use this version as the final CS2 map-conditioned prop model until that extension is implemented and validated.

## API

Call `trpc.simulation.run.mutate({ ... })` with:
- `sport`: cs2, nba, nfl, nhl, mlb, ncaab or ncaaf.
- `trials`: 100–20,000 at the API boundary (worker supports up to 100,000 for controlled offline use).
- `players`: one baseline projection per player; `teamId` groups game context.
- `props`: market-specific mean/dispersion overrides; set the same `scopeKey` for alternate lines that must share one simulated outcome.
- `slips`: exact quoted total-return multiplier or a complete active-leg/hit payout table.
- `cs2Maps`: optional map inputs for CS2 map-round summaries.

All inputs must come from timestamped, verified upstream data. Missing/stale odds or missing payout rules must remain WATCHLIST_ONLY / no official +EV recommendation. The simulation itself does not fetch odds, verify rosters, determine event map pools, or authorize a pick.

## Settlement conventions

- Decimal odds and offered multipliers are total-return multipliers including returned stake.
- Straight EV is `(P(win) × decimalOdds + P(push) - 1) × 100`.
- Push-adjusted break-even win probability is `(1 - P(push)) / decimalOdds`.
- Slip payout tables must contain every `activeLegs:hits` cell. Missing cells are rejected rather than treated as zero.
- `jointProbAllHit` means every originally selected leg wins with no pushes. The hit-count histogram counts wins; pushes are separately applied to settlement.

Platform-specific rules must be captured from the exact current platform quote and stored with the prediction. Do not reuse a generic payout table across Chalkboard, PrizePicks, Underdog or sportsbook products.

## Validation and next hardening

The included tests cover deterministic seeds, shared alternate-line outcomes, MR12/MR3 round totals, unknown slip legs and incomplete payout tables. Before enabling automated recommendations, add sport-specific calibration and reconciliation tests, full CS2 player/round coupling, BO3/BO5 conditional map appearance, map-specific scopes, and persistence of both recommended and rejected predictions. A successful simulation is not itself evidence of +EV.
