# Hierarchical Monte Carlo Simulation

## Runtime and API

The premium-authenticated tRPC endpoint is \`simulation.run\`. The singleton Node worker uses a 96 MB old-generation heap cap, 16 MB young-generation cap, a 20-second job timeout, and a queue capped at 20 pending requests. The worker is emitted as a standalone \`dist/simulation/worker.js\` artifact; it is not embedded in the main server bundle.

Supported sports: CS2, NBA, NFL, NHL, MLB, NCAAB and NCAAF.

For NBA/NFL/NHL/MLB/college sports, the sport-specific projection layer supplies a player mean and dispersion for each market/scope. The common simulation layer applies a mean-one shared game-environment shock and samples Gamma-Poisson (negative-binomial) outcomes. Alternate lines with the same player, market and scope key share one simulated outcome. This is a count-distribution layer, not a substitute for minutes, snaps, usage, plate appearances, goalie workload, lineups or sport-specific event models.

## CS2 round-conditioned simulation

CS2 requests must provide:
- \`cs2Format\`: BO1, BO3 or BO5.
- Exactly 1, 3 or 5 ordered map inputs, with event-specific map pool/veto and side win probabilities already verified upstream.
- All 10 confirmed starting players in \`players\` and \`cs2PlayerRates\`, exactly five per team.
- Bayesian-shrunk CT/T kills per round, kill dispersion, weapon-mix headshot share, optional CT/T assist rates, deaths per round and economy multiplier.
- A CS2 market and optional scope: map_1, map_2, map_3, maps_1_2, maps_1_3 or series.

The worker simulates MR12 regulation, MR3 overtime, map wins and BO1/BO3/BO5 map appearance. Each player's kills are sampled conditionally on their realized CT/T rounds; headshots are conditional on kills, assists are sampled from side-specific assist rates, and deaths respond to team round wins/losses. A soft kill-volume ceiling is applied only to complete five-player rosters. Multi-leg slip outcomes are evaluated from the same trial paths.

The overlap-aware `computeShrunkPlayerRates` helper consumes L5/L10/L20/90d/6m aggregates and role priors. It uses one recent window rather than summing overlapping windows, subtracts the selected recent sample from the six-month aggregate before constructing the historical prior, returns posterior variance, and retains L5/L10 as diagnostics. The worker does not discover rosters, infer the tournament map pool, perform veto prediction, or obtain live market lines. Those must be supplied by upstream verified feeds. A missing/uncertain lineup, map pool, line, price or payout rule must remain WATCHLIST_ONLY / no official +EV recommendation.

## Other sports

NBA, NFL, NHL, MLB, NCAAB and NCAAF currently use the shared Gamma-Poisson layer with game-level correlation. Their sport-specific projection adapters must supply market/scope means and dispersion based on minutes/rotation and usage (basketball), snaps/routes/touches (football), shifts/goalie workload (hockey), plate appearances/lineup slot and pitcher context (baseball), and their college equivalents. A projection for one market must not be reused as another market's mean. Same-game correlation remains an approximation until sport-specific joint event models are added and calibrated.

## Settlement conventions

- Decimal odds and offered multipliers are total-return multipliers including returned stake.
- Straight EV is \`(P(win) × decimalOdds + P(push) - 1) × 100\`.
- Push-adjusted break-even win probability is \`(1 - P(push)) / decimalOdds\`.
- Slip payout tables must contain every \`activeLegs:hits\` cell. Missing cells are rejected.
- \`jointProbAllHit\` means every originally selected leg wins with no pushes. The hit-count histogram counts wins; pushes are separately applied to settlement.
- Platform-specific payout tables must come from the exact current quote/rules and be versioned with the prediction. Do not reuse a generic table across Chalkboard, PrizePicks, Underdog or sportsbook products.

## Validation status and remaining work

Tests cover deterministic seeds, shared alternate-line outcomes, MR12/MR3 round totals, CS2 player props conditioned on simulated rounds, BO3 map-3 appearance, complete-roster requirements, unknown slip legs and incomplete payout tables.

Before automated recommendations: connect the Bayesian helper to timestamped source aggregates and calibrate its role priors; add source timestamps and effective sample sizes; persist both recommended and rejected predictions; add sport-specific projection adapters and reliability/CLV reporting; validate model calibration and market settlement definitions by platform. A successful simulation is not itself evidence of +EV.
