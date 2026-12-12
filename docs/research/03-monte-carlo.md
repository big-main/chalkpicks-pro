# Monte Carlo simulations for ChalkPicks Pro

## Scope and conclusion

**Evidence.** Monte Carlo simulation is a way to propagate uncertainty through a probabilistic sports model by repeatedly drawing outcomes from specified distributions. The simulation does not create predictive power by itself: the quality of the resulting probabilities depends on the event model, its inputs, and calibration. Sports-forecasting research describes a pipeline of schedule/event outcomes, strength estimation, probability forecasting, and (where relevant) market comparison; it also warns that observed forecast error mixes model error, strength-estimation error, and irreducible randomness [1].

**Proposal.** ChalkPicks should expose Monte Carlo as an uncertainty and scenario layer for a read-only analytics product. It should report distributions, intervals, calibration history, and data timestamps—not execution instructions, guaranteed outcomes, or wagering/trading actions.

## What the method measures

For a game, let `X` be a vector of uncertain latent and observed quantities: team/player strength, expected scoring or possession outcomes, injuries, lineup availability, weather, and game-state events. A base model defines `p(y | X, context)`. A Monte Carlo run samples `X` and/or `y` repeatedly, producing empirical estimates such as:

`P(event) ≈ (1/N) Σᵢ I(event occurs in draw i)`.

The output is therefore an estimated probability or predictive distribution: win/tie/loss, score, margin, total, player prop range, playoff qualification, or season standing. Simulation uncertainty itself is approximately `sqrt(p(1-p)/N)` for a simple Bernoulli event, so increasing `N` reduces Monte Carlo sampling noise but cannot repair biased inputs or a misspecified model.

A useful distinction is **aleatoric uncertainty** (randomness in the event conditional on parameters) versus **epistemic uncertainty** (uncertainty about parameters, strengths, and data). A plug-in simulation samples only game randomness; a posterior/predictive simulation samples parameter draws too. Stan defines the posterior predictive distribution as `p(y_rep | y) = ∫ p(y_rep | θ) p(θ | y) dθ` and recommends comparing replicated data with observed data using means, standard deviations, quantiles, and relevant domain statistics [4].

## Evidence-backed model structures

1. **Binary or multiclass outcome model.** Estimate a latent score or logit `η`, then `P(home win)=σ(η)=1/(1+e^-η)`. Draw a Bernoulli outcome, or use a calibrated multiclass probability vector for home win/draw/away win. Calibration means that predictions near 0.8 should occur about 80% of the time in the corresponding class; reliability diagrams compare predicted probability bins with observed frequencies [3].

2. **Score-distribution model.** For sports with count-like scores, a starting point is `H ~ Poisson(λ_H)` and `A ~ Poisson(λ_A)`, with `P(H=h,A=a)=Pois(h;λ_H)Pois(a;λ_A)`. A log-link can set `log λ_H = α + home_advantage + attack_H - defense_A + covariates` and analogously for the away side. Dixon and Coles developed a Poisson regression model for association-football scores, accounting for the data structure and dynamic team performance [5]. In practice, use sport-specific dependence/overdispersion adjustments when diagnostics show that independent Poisson draws are inadequate.

3. **State-transition or possession model.** For basketball, football, hockey, or baseball, define states such as possession/inning, down-distance, outs/base state, or score/time. Draw the next event from a conditional distribution and advance the state until the game ends. This supports player availability, pace, substitutions, and correlated game paths, but it requires richer event data and careful leakage controls.

4. **Hierarchical/Bayesian model.** Partial-pool team/player effects across seasons, leagues, or roles; draw parameters from posterior samples, then simulate event paths. This is useful when teams or players have limited samples, but priors and posterior diagnostics must be monitored.

5. **Scenario ensemble.** Run explicit, labeled scenarios (for example, lineup status or minutes restriction) rather than silently blending assumptions. Each scenario should show its assumptions, source timestamps, and sensitivity relative to the baseline.

## Required data inputs

- Historical schedules, game identifiers, venue/home-away status, final scores, period/inning/game-state outcomes, postponements, and competition rules.
- Team and player features with as-of timestamps: rolling performance, opponent-adjusted strength, usage/minutes, rest/travel, injuries, confirmed or projected lineups, and role/rotation information.
- Sport-specific event data. MLB Statcast’s official CSV documentation includes pitch type, game date, release speed, pitcher/batter IDs, pitch result, count, inning, base occupancy, pitch movement, launch speed/angle, spin, and fielding IDs [6]. The documentation also notes a measurement-definition change for `plate_x` and `plate_z` in 2026 because of the ABS system; a production pipeline must version such field definitions rather than treating the series as perfectly homogeneous [6].
- Optional context: weather, roof/surface, referee/umpire, altitude, and travel. Every feature needs provenance, effective time, and a missingness flag.
- Market data may be used only as a timestamped comparison or calibration feature where licensing permits. Do not present it as an instruction to bet or trade. Never use post-event information in a pre-event forecast.
- Reproducibility metadata: model version, feature snapshot ID, random seed policy, number of draws, simulation timestamp, and code/data hashes.

## Validation and failure modes

**Core metrics.** Use chronological, rolling-origin evaluation rather than random train/test splits. For binary outcomes calculate Brier loss `N⁻¹Σ(pᵢ-yᵢ)²`, log loss `-N⁻¹Σ[yᵢlog pᵢ +(1-yᵢ)log(1-pᵢ)]`, calibration plots, calibration intercept/slope, and discrimination metrics such as ROC-AUC only as secondary diagnostics. Scikit-learn cautions that Brier and log loss combine reliability, resolution, and outcome uncertainty; a lower Brier score alone does not prove better calibration [3]. For multiclass outputs, use multiclass log loss, multiclass Brier, classwise reliability, and a proper scoring rule aggregated across classes.

**Distributional checks.** Compare simulated versus observed score/margin/total distributions, means, variance, quantiles, tail rates, correlation structures, shutout/extra-time rates, and sport-specific events. Posterior predictive checks explicitly compare statistics computed on replicated and observed data; systematic variance or tail differences indicate a misspecified model [4]. Track coverage of 50/80/90% predictive intervals and interval sharpness. Report Monte Carlo standard error and stop only when it is below a declared tolerance for key displayed probabilities.

**Main failure modes.** (a) Leakage from closing odds, final lineups, or post-game data; (b) stale or wrong injury/lineup status; (c) treating correlated scoring events or shared weather/game script as independent; (d) overdispersion and heavy tails hidden by Poisson/Normal assumptions; (e) regime changes such as rule, equipment, tracking, or officiating changes; (f) nonstationary team/player strength; (g) selection bias and survivorship bias; (h) sparse player samples and unstable features; (i) calibration drift; (j) false precision from too few simulation draws; (k) double-counting information when market-derived features and performance features overlap; and (l) users interpreting probability as certainty or expected return.

## Freshness, privacy, and safety boundaries

**Freshness proposal.** Pre-game probabilities should be recomputed when a material input changes: confirmed lineup/injury, starting pitcher/quarterback, postponement, venue/weather update, rule-status change, or a meaningful data correction. Store `as_of` timestamps and show “last updated” prominently. Live simulations need event-level refreshes and a clear stale-data state; do not show live probabilities when the feed is delayed, missing, or internally inconsistent. Retrain or recalibrate on a declared cadence and additionally after drift alarms; backtest across historical rule/tracking changes.

**Privacy/safety proposal.** Use licensed, aggregate, or public sports data. Avoid collecting or exposing sensitive personal health information; store only the minimum injury/availability label needed for modeling, with source and uncertainty. Do not infer private medical conditions. Keep the product read-only: no sportsbook account access, order placement, wallet actions, payment changes, or automated wagering. Label simulations as estimates, disclose assumptions and uncertainty, retain audit logs, and include responsible-use language. Do not claim guaranteed wins, “sure things,” or personalized financial advice.

## Concrete ChalkPicks modules (proposals)

- **Game Simulation Card:** win/tie/loss probabilities, median and percentile score/margin/total, number of draws, Monte Carlo standard error, model/data timestamp, and a short assumptions drawer.
- **Scenario Lab:** side-by-side baseline and labeled lineup, minutes, weather, or pace scenarios; show probability deltas and sensitivity, not action recommendations.
- **Player Distribution Explorer:** simulated minutes, attempts, yards/points/strikeouts/etc. with 10th/50th/90th percentiles and a data-confidence badge.
- **Calibration Center:** rolling reliability diagrams, Brier/log-loss trends, calibration intercept/slope, coverage, and sport/league segmentation. Make sample size visible.
- **Simulation Health panel:** feed freshness, missing inputs, model version, drift alerts, posterior-predictive diagnostics, and Monte Carlo error threshold.
- **Season/Playoff Simulator:** simulate remaining schedule to estimate qualification, seed, and matchup distributions. Cite the schedule and show rule/tiebreaker assumptions.
- **Read-only API/export:** return probabilities, quantiles, scenarios, provenance, and timestamps; omit execution endpoints and any “place order” semantics.

## References

[1]: https://pmc.ncbi.nlm.nih.gov/articles/PMC9199346/ "Artificial data in sports forecasting: a simulation framework for analysing predictive models in sports"
[2]: https://doi.org/10.1007/s10257-022-00560-9 "Artificial data in sports forecasting DOI"
[3]: https://scikit-learn.org/stable/modules/calibration.html "Probability calibration — scikit-learn"
[4]: https://mc-stan.org/docs/stan-users-guide/posterior-predictive-checks.html "Posterior and prior predictive checks — Stan User’s Guide"
[5]: https://doi.org/10.1111/1467-9876.00065 "Modelling Association Football Scores and Inefficiencies in the Football Betting Market"
[6]: https://baseballsavant.mlb.com/csv-docs "Statcast Search CSV Documentation — Baseball Savant / MLB"
[7]: https://journals.sagepub.com/doi/abs/10.1177/1527002513490172 "Using Monte Carlo Simulation to Calculate Match Importance"
