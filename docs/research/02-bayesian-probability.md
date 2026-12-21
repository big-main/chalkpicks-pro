# Bayesian probability models for ChalkPicks Pro

## Scope and conclusion

Bayesian probability models estimate a distribution over unknown quantities—such as team strength, scoring rates, player availability effects, or a game outcome—by combining a prior with observed data. The practical product value is not a single “pick”; it is a probability distribution with uncertainty, provenance, and an update path as new information arrives. Stan defines the posterior predictive distribution as the integral of a new-observation likelihood over the posterior parameter distribution, `p(y_rep | y) = ∫ p(y_rep | θ) p(θ | y) dθ` [1].

For ChalkPicks Pro, the safest first implementation is read-only: generate calibrated win/cover/total probabilities, intervals, scenario comparisons, and model-health diagnostics. Do not automate wagering, trading, execution, wallet actions, or payment changes.

## What the method measures

A Bayesian model measures uncertainty conditional on stated assumptions and available evidence. A prior expresses pre-data beliefs; a likelihood describes how data arise given parameters; Bayes’ rule gives the posterior:

`p(θ | D) = p(D | θ) p(θ) / p(D)`.

The posterior predictive distribution propagates both parameter uncertainty and outcome noise. This is useful for sports because team and player effects are only partially observed, samples are unequal, and new-season or newly traded players require sensible shrinkage. A hierarchical model can share information across teams, players, seasons, or leagues while allowing group-specific effects. Evidence: a documented soccer application used a Bayesian hierarchical model to estimate team characteristics and predict match scores, and explicitly discussed model fit and overshrinkage [6].

Bayesian output should therefore include a point probability plus credible intervals, scenario probabilities, and a timestamped data snapshot. A probability is not a guarantee, causal attribution, or a claim that an outcome is “due.”

## Useful model structures and formulas

1. **Binary outcome model.** For win/lose or cover/no-cover, let `y_g ~ Bernoulli(p_g)` and `logit(p_g) = α + h_g + βᵀx_g`, where `h_g` is home advantage and `x_g` contains pre-game covariates. Priors should be weakly informative and checked with prior predictive simulation.

2. **Hierarchical team-strength model.** Let team attack and defense effects be partially pooled: `attack_t ~ Normal(μ_attack, σ_attack)` and `defense_t ~ Normal(μ_defense, σ_defense)`. A score-rate version can use `λ_home = exp(α + h + attack_home - defense_away + βᵀx)` and `λ_away = exp(α + attack_away - defense_home + βᵀx)`, with Poisson or negative-binomial observations. Partial pooling stabilizes sparse teams and new rosters, but excessive shrinkage can erase genuine differences; the soccer study reports overshrinkage as a practical issue [6].

3. **Basketball possession/points model.** Use team and opponent effects on expected points per possession and pace, then simulate possessions and score margins. NBA’s official glossary defines many usable inputs and formulas, including assist ratio `(AST * 100) / POSS` and 2-point frequency `(2FGA)/(FGA)` [2]. A product implementation should model the data-generating unit explicitly rather than treating box-score rates as independent observations.

4. **Baseball event model.** Model plate-appearance or batted-ball probabilities using batter, pitcher, handedness, park, count, and defense effects. MLB Statcast documents exit velocity, launch angle, barrels, expected batting average, expected wOBA, pitch velocity, movement, spin, sprint speed, and catch probability [3]. These can enter as covariates or latent skill summaries; they are not automatically causal effects.

5. **Sequential updating.** Maintain a posterior or sufficient statistics snapshot and update when an official result, lineup, injury status, weather report, or market observation arrives. Refit or reweight when the feature definition, league environment, or data-generating process changes. Do not update from a stale or unverified source merely because it is recent.

6. **Market-implied comparison (read-only).** For decimal odds `d`, implied probability is `1/d`; for positive American odds `a`, it is `100/(a+100)`; for negative American odds `a`, it is `(-a)/((-a)+100)`. Smarkets documents these conversions and notes that displayed implied probabilities can reflect bookmaker margin [4]. ChalkPicks may display market-implied probabilities as a reference layer, clearly labeled as market information rather than model truth. Do not infer executable value or recommend a wager.

## Required data inputs

- Stable event IDs, league/season, scheduled start time, venue, home/away designation, and final result labels.
- Historical team/player performance with the exact definition, unit, and observation window. For NBA, retain possessions and official glossary definitions [2].
- Sport-specific event data: MLB Statcast fields such as exit velocity, launch angle, pitch velocity, movement, spin, and expected-statistic fields [3]; for other sports, play-by-play or possession/event feeds with documented schema.
- Availability and lineup state, with source timestamp, status, and an audit trail. Treat projected lineups and injury news as uncertain inputs, not facts, until confirmed.
- Context features: rest, travel, venue/park, weather when relevant, referee/official assignment where legally and operationally appropriate, and rule/format version.
- Optional market reference snapshots: timestamped prices, bid/ask or listed odds, market status, and venue. Kalshi’s public documentation exposes series, markets, prices, volume, and orderbook data, and warns that REST responses may lag the exchange by seconds; it recommends WebSockets for current state [5].
- Data-quality fields: source, retrieval time, effective time, revision/version, missingness, and whether the feature was available before the prediction cutoff. This is required to prevent look-ahead leakage.

## Validation metrics and diagnostics

- **Log loss / negative log likelihood:** rewards calibrated probabilities and penalizes confident errors. Report by league, market type, probability bin, and time horizon.
- **Brier score:** mean squared error between predicted probability and binary outcome, `BS = (1/N) Σ(p_i - y_i)^2`. Decompose into reliability/calibration, resolution, and uncertainty where practical. Do not use Brier score alone: a model can have a favorable aggregate score while being poorly calibrated in important segments.
- **Calibration:** reliability diagrams, calibration intercept/slope, expected calibration error with documented binning, and coverage of credible intervals. Evaluate out-of-time and by subgroup such as home/away, favorite/underdog, team, and season.
- **Discrimination:** ROC-AUC or PR-AUC can be reported, but they do not establish calibration or economic value. Use them as secondary metrics.
- **Posterior predictive checks:** Stan recommends simulating replicated datasets from the posterior predictive distribution and comparing means, standard deviations, quantiles, extremes, and domain-specific statistics with the observed data [1]. A mismatch in dispersion can reveal a misspecified Poisson model, suggesting a negative-binomial or varying-effects alternative [1].
- **Simulation-based calibration and sampler health:** where feasible, verify interval coverage on simulated data; monitor effective sample size, R-hat, divergences, treedepth, and Monte Carlo standard error. These are model-computation diagnostics, not proof of predictive accuracy.
- **Baselines and ablations:** compare against league-rate, Elo/logistic, market-implied (de-vigged only if methodology is documented), and simple rolling averages. Remove feature groups to measure incremental contribution.
- **Backtest protocol:** use rolling-origin or season-forward splits; freeze the information set at prediction time; preserve historical revisions; never tune on the evaluation window. Track performance drift and recalibration needs.

## Failure modes

- **Data leakage:** using final lineups, revised Statcast classifications, closing prices, or post-event information in an earlier forecast.
- **Non-stationarity:** rule changes, schedule changes, officiating changes, ball/equipment changes, coaching/roster turnover, and changing league offense invalidate old priors or coefficients.
- **Sparse and selective data:** injuries and minor-league call-ups create missing-not-at-random observations; naive imputation can make uncertainty look smaller than it is.
- **Overdispersion and dependence:** Poisson assumptions can understate variance; team outcomes, possessions, and player minutes are not independent. Stan’s posterior predictive example shows how a Poisson model can fit the mean yet miss dispersion [1].
- **Overshrinkage or overfitting:** hierarchical priors can pull real extremes toward the league mean; flexible models can memorize teams or seasons. Use prior predictive checks, regularization, and out-of-time validation.
- **Confounding and proxy misuse:** a predictive feature is not necessarily causal. Avoid presenting injury, demographic, or personal data as a deterministic explanation.
- **Market microstructure noise:** stale quotes, thin markets, wide spreads, suspended markets, and venue-specific margins can make market reference probabilities misleading. Kalshi documents cached REST lag and its binary orderbook structure [5].
- **False precision:** displaying 63.42% without an interval, sample size, timestamp, and model version encourages overinterpretation.
- **Outcome-label ambiguity:** pushes, voids, overtime rules, postponed games, doubleheaders, and alternate lines require explicit label policy.

## Freshness, privacy, and safety boundaries

Freshness should be field-specific. Live prices and orderbooks may require seconds-level refresh and a staleness badge; lineups/injuries should refresh on publication and again near start time; play-by-play can be event-level; season priors can update daily or weekly; model retraining can be scheduled after enough new labeled outcomes rather than on every event. Kalshi explicitly states that market-data REST responses can lag by several seconds and that filtered listings can lag longer [5]. MLB notes that real-time pitch classifications can change as data are reviewed [3], so ChalkPicks must preserve revisions and show “provisional” status where applicable.

Privacy boundaries: use only licensed, public, or user-authorized data; minimize retention; do not expose private medical details; store source and consent metadata; separate personally identifiable information from analytic identifiers; restrict access and encrypt sensitive operational data. Safety boundaries: read-only analytics and education only; no order placement, bankroll or staking instructions, wallet actions, account credentials, payment changes, or claims of guaranteed profit. Any market comparison should be contextualized as a probabilistic reference and include timestamp, source, and stale-data warning.

## Concrete ChalkPicks modules (proposals)

1. **Bayesian Game Probability panel:** win, cover, and total distributions with posterior mean, 50/80/95% intervals, timestamp, model version, and “data available as of” cutoff.
2. **Team/Player strength dashboard:** partially pooled attack, defense, pace, shooting, pitching, and availability effects with sample size and shrinkage explanation.
3. **Scenario lab:** compare confirmed lineup, probable lineup, minutes cap, weather, and rest scenarios. Show probability deltas, not an imperative action.
4. **Calibration center:** reliability plots, Brier/log-loss trends, coverage, subgroup slices, drift alerts, and baseline comparisons.
5. **Posterior predictive game simulator:** simulate score, margin, totals, and event distributions; expose quantiles and tail risk while clearly labeling simulations as model outputs.
6. **Market context read-only card:** show timestamped odds/price conversion, spread/overround where calculable, source, and staleness. No “bet now,” execution, or value recommendation.
7. **Data provenance and freshness ledger:** source URL/provider, retrieval time, revision state, feature availability cutoff, missingness, and model hash.
8. **Model governance console:** prior version, training window, feature schema, validation snapshot, approval status, and rollback path.

These modules are proposals. The cited claims about Bayesian predictive checks, official sports-stat definitions, odds conversion, and market-data freshness are evidence from the references below.

## References

[1]: https://mc-stan.org/docs/stan-users-guide/posterior-predictive-checks.html "Stan User’s Guide: Posterior and Prior Predictive Checks"
[2]: https://www.nba.com/stats/help/glossary "NBA Stats Official Stat Glossary"
[3]: https://baseballsavant.mlb.com/gamefeed "MLB Baseball Savant Statcast Gamefeed and Glossary"
[4]: https://help.smarkets.com/hc/en-gb/articles/214058369-How-to-calculate-implied-probability-in-betting "Smarkets: How to Calculate Implied Probability in Betting"
[5]: https://docs.kalshi.com/getting_started/quick_start_market_data "Kalshi API Documentation: Quick Start Market Data"
[6]: https://statmodeling.stat.columbia.edu/2010/05/07/bayesian_hierar_1/ "Statistical Modeling: Bayesian Hierarchical Model for the Prediction of Soccer Results"
