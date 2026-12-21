# Machine Learning for Player Projections

## Scope and conclusion

**Evidence:** Player projection is a forecast of a player’s future opportunity-adjusted production, not a claim that a single observed box-score outcome is true ability. Strong practical designs combine recent performance with context, shrink noisy small samples toward appropriate population means, and return uncertainty rather than only a point estimate. A peer-reviewed baseball model uses hierarchical Bayes, age, position, ballpark/team effects, time evolution, and mixture-based shrinkage; it evaluates a held-out season and produces predictive intervals [1]. A separate peer-reviewed component model decomposes batting and pitching into component rates, estimates them with Bayesian random effects, and aggregates them to improve subsequent-season predictions [2].

**Proposal for ChalkPicks Pro:** Start with sport-specific, interpretable projection services for NBA and MLB, with NFL as a later extension. For each player and forecast horizon, publish a point estimate, an interval or quantiles, a freshness timestamp, the data cutoff, sample size, and a short explanation of the strongest drivers. Keep outputs read-only and informational; do not execute wagers, trades, wallet actions, or payments.

## What the method measures

A projection model estimates a conditional distribution such as `P(Y_{player,next game} | history, opportunity, opponent, role, venue, rest, and information available at forecast time)`. `Y` should be a clearly defined target: minutes, points, rebounds, assists, three-pointers, strikeouts, hits, total bases, carries, receptions, or another sport-native statistic. The model must separate **opportunity** (minutes, plate appearances, routes, carries, team possessions) from **rate/efficiency** (points per minute, HR per at-bat, yards per route) because usage changes can dominate the forecast.

ML can learn nonlinear interactions and update quickly, but it does not remove measurement error, selection bias, injuries, role uncertainty, or distribution shift. A 2026 scoping review finds that sports ML utility depends heavily on input-data quality and that many studies have weak transferability because populations and contexts are incompletely reported [3].

## Model structures and formulas

1. **Hierarchical rate model (evidence-backed pattern).** For a count of successes `Y_i` out of opportunities `M_i`, use `Y_i ~ Binomial(M_i, theta_i)` and `logit(theta_i) = alpha_group + beta_context + f_age(age_i) + u_player + ...`. The published baseball model uses a smooth age trajectory by position, contextual effects, latent mixtures, and shared information across players and time [1]. For ChalkPicks, use partial pooling so rookies and low-volume players do not receive unstable extremes.

2. **Poisson/negative-binomial count model (proposal).** For counts over a forecast window, `Y_i ~ NegBin(mu_i, phi)` and `log(mu_i) = log(opportunity_i) + eta_i`; `eta_i` can be produced by a regularized GLM, gradient-boosted trees, or a neural model. Use negative binomial when variance exceeds the mean. For bounded percentages, use binomial/beta-binomial rather than unconstrained regression.

3. **Two-stage opportunity × rate model (proposal).** Estimate `E[opportunity]` and `E[rate | opportunity]` separately, then calculate `E[production] = E[opportunity] * E[rate]`. For a full distribution, simulate opportunity and rate jointly or model residual dependence. This makes a projected minutes/plate-appearance change visible instead of hiding it in one opaque prediction.

4. **Component aggregation (evidence-backed pattern).** Estimate strikeout, walk, home-run, hit, or other component probabilities separately, then aggregate them into derived outcomes. Albert reports that separate-and-aggregate Bayesian random-effects predictions improve future batting measures over standard shrinkage [2].

5. **Probabilistic calibration (evidence-backed requirement).** A probability near 0.80 should correspond to about 80% empirical occurrence in comparable cases [4]. Use an untouched calibration period and isotonic or sigmoid/temperature scaling where appropriate. For intervals, report empirical coverage and width; do not label an uncalibrated model “confidence.”

## Required data inputs

- **Identity and eligibility:** stable provider player ID, team, position/role, league, game ID, season, event timestamp, status, and source lineage.
- **Historical outcomes:** game logs and event-level data at the finest reliable grain; rolling and exponentially weighted aggregates; opportunity denominators; opponent and venue context.
- **Role/opportunity:** projected starter/lineup status, minutes or plate-appearance expectation, batting order, snap/route/carry share where available, substitution/rotation patterns, and team pace/possessions.
- **Availability and context:** official injury/active status, rest days, travel, schedule density, weather/roof where sport-relevant, opponent strength, defensive matchup, and venue/park factors. Treat unverified reports as low-confidence features or exclude them.
- **Tracking/skill features:** for MLB, Statcast exposes pitch velocity, spin, movement, exit velocity, launch angle, sprint speed, arm strength, catch probability, and related metrics [5]. Baseball Savant documents event fields such as player IDs, pitch type, count, release speed, plate location, launch speed/angle, spin, scores, and rest intervals; field definitions can change, including plate-location conventions from 2026 [6]. For NBA, official documentation says Second Spectrum tracks player and ball movement 25 times per second, while lineups go back to 2008 and advanced stats to 1996-97 [7].
- **Data quality metadata:** observed-at time, received-at time, provider/version, null flags, backfill/correction status, and whether the value was available before the prediction timestamp.

## Validation metrics and failure modes

Use rolling-origin or time-series validation. Random cross-validation can train on future data and evaluate past data; scikit-learn’s `TimeSeriesSplit` is designed to preserve temporal order and supports a gap between train and test windows [8]. Hold out the latest games/months/seasons, and split by player or team for stress tests when leakage through repeated entities is possible.

For continuous targets, report MAE, RMSE, median absolute error, signed bias, and weighted errors by opportunity bucket. For count distributions, report Poisson/negative-binomial deviance and interval coverage. For binary or categorical events, report log loss and Brier loss; Brier loss is the mean squared difference between predicted probability and outcome, with lower values better [9]. Use reliability diagrams and calibration error, but interpret Brier as a combined calibration, resolution, and uncertainty score rather than calibration alone [4]. Compare against simple baselines: last-N weighted average, league/position mean, shrinkage baseline, and a provider consensus where legally permitted.

Primary failure modes are leakage from post-game fields or later injury/news updates; survivorship and selection bias; nonstationary rules, tracking systems, and roles; small-sample variance; correlated players and team-level opportunity constraints; missing-not-at-random tracking; label revisions; and overconfident intervals. MLB’s documentation explicitly records deprecated fields and a 2026 change in plate-coordinate definition [6]. NBA states tracking is not equivalent to complete historical availability and that advanced/base statistics have different histories and update schedules [7]. Monitor error by sport, season, player tenure, role, team, venue, and data completeness. Freeze a feature’s as-of timestamp and retain model/version lineage for every displayed forecast.

## Freshness, privacy, and safety boundaries

- **Freshness proposal:** ingest official status and lineup/role signals continuously when available; recompute near game time after confirmed status changes; refresh post-game outcomes after the provider’s correction window. NBA says base statistics update in real time and advanced stats generally 10–15 minutes after game completion [7]. MLB event/tracking feeds should be treated as provider-timestamped and may be corrected or backfilled.
- **Cutoff discipline:** every forecast must show `generated_at`, `data_as_of`, `model_version`, and `last_successful_ingestion`. If freshness SLA or source health fails, show stale/unavailable rather than silently serving old projections.
- **Privacy:** use licensed/public sports data and team/player identifiers only as permitted by provider terms. Do not infer or expose protected health information, private medical details, precise location, biometrics, or sensitive personal traits. Avoid using athlete-level data that is not authorized for the product.
- **Safety/product boundary:** projections are informational analytics, not guaranteed outcomes or individualized financial advice. Keep the feature read-only. No order placement, wagering execution, account funding, wallet connection, payment modification, or automated action should be coupled to the model.
- **Explainability:** show feature groups and uncertainty drivers, not sensitive raw data. Include “why this moved” events such as role change, rest change, opponent, or data correction, with source and timestamp.

## Concrete ChalkPicks modules (proposals)

1. **Player Projection API:** versioned tRPC read procedure returning target, horizon, mean/median, p10/p25/p75/p90, sample size, freshness, data cutoff, model version, and calibration status.
2. **Projection Cards:** read-only NBA/MLB cards showing the estimate beside a transparent baseline, interval, recent trend, opportunity estimate, and top three driver groups.
3. **Role and Availability Monitor:** an ingestion-backed panel that marks confirmed, probable, questionable, inactive, and stale signals; it should suppress or widen forecasts when role certainty is low.
4. **Projection Backtest Lab:** internal/admin page with rolling-origin folds, baseline comparisons, MAE/RMSE/log loss/Brier, calibration plots, interval coverage, subgroup slices, and drift alerts.
5. **Freshness and Lineage Panel:** source health, last successful fetch, correction/backfill flags, schema version, and model artifact hash.
6. **Player Trend and What-Changed View:** compare the current projection with the previous run and attribute changes to new opportunity, new performance evidence, opponent/context, or source correction.
7. **Conservative uncertainty badges:** use “high/medium/low data support” based on sample size, missingness, role certainty, and calibration—not a marketing “win probability.”

## References

[1]: https://faculty.wharton.upenn.edu/wp-content/uploads/2009/11/Shanejensen.traj09.pdf "Hierarchical Bayesian Modeling of Hitting Performance in Baseball"
[2]: https://www.degruyterbrill.com/document/doi/10.1515/jqas-2015-0063/html "Improved component predictions of batting and pitching measures"
[3]: https://pmc.ncbi.nlm.nih.gov/articles/PMC13245235/ "Machine learning applications in sport: a scoping review"
[4]: https://scikit-learn.org/stable/modules/calibration.html "Probability calibration"
[5]: https://www.mlb.com/glossary/statcast "MLB Statcast Glossary"
[6]: https://baseballsavant.mlb.com/csv-docs "Baseball Savant Statcast Search CSV Documentation"
[7]: https://www.nba.com/stats/help/faq "NBA.com/Stats Frequently Asked Questions"
[8]: https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html "TimeSeriesSplit"
[9]: https://scikit-learn.org/stable/modules/generated/sklearn.metrics.brier_score_loss.html "Brier score loss"
