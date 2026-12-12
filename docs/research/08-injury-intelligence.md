# Automated injury intelligence

## Scope and conclusion

Automated injury intelligence should be implemented as a **read-only availability and uncertainty layer**, not as medical diagnosis or betting execution. The most defensible first release is a timestamped evidence pipeline that normalizes official league statuses, tracks changes, estimates the probability a player is unavailable or meaningfully limited, and explains the evidence and uncertainty. A hidden-state/event-time model can add value later, but it must not imply that a public model can diagnose an injury or replace team medical decisions.

The evidence base supports multifactor injury modeling: risk is influenced by intrinsic factors and extrinsic factors such as workload and environment, while published studies remain heterogeneous in populations, injury definitions, features, preprocessing, and validation. The 2025 review specifically calls for external validation, interpretability, and real-world generalizability [1]. The earlier systematic review found only 11 eligible peer-reviewed studies, many with small samples and sport-specific cohorts, which is a strong warning against broad claims of generalization [2].

## What the method measures

**Observed availability.** Official reports provide a categorical, time-varying participation state such as Available, Questionable, or Out, plus a reason. The NBA currently requires teams to report injuries, illness, other medical conditions, or rest; it sets pregame deadlines and says reports are updated continually [3]. A live official report contains game date/time, matchup, team, player, current status, and reason fields [4].

**Latent availability risk.** A model may estimate \(P(Y*{p,g}=1\mid X*{p,t})\), where \(Y*{p,g}=1\) means player \(p\) is unavailable or below a declared participation threshold for game \(g\), and \(X*{p,t}\) is information available at timestamp \(t\). This is an operational forecast of a public outcome, not a diagnosis. Separate targets are preferable: (a) inactive/not playing, (b) active but restriction/role uncertainty, and (c) return-to-play recurrence within a defined horizon.

**Impact uncertainty.** Availability alone is not player impact. A separate, transparent layer can estimate expected minutes/role delta, for example \(\Delta M=E[M\mid status, context]-E[M\mid available]\), and propagate it into team-level rotation uncertainty. This should be labeled as a product estimate, not an official medical fact.

**Change-point intelligence.** A status transition (e.g., Questionable → Out) is a measurable event. Useful derived quantities are time-to-first-report, time-to-last-update, update count, and status-transition direction. These are evidence features and should retain source timestamp and raw text.

## Evidence-backed model structures

1. **Transparent baseline (recommended first).** Regularized logistic regression for a binary target: \(\text{logit}(p)=\beta_0+\beta^T x\). Features can include current status, historical team/player status-transition rates, days since last game, recent official report language, back-to-back indicator, and sport/season. Use one-hot encoding and missingness indicators. A calibrated baseline is preferable to an opaque model when positives are rare and explanation matters.

2. **Time-to-event model (proposal).** A discrete-time hazard model estimates \(h*{p,t}=P(Y*{p,t}=1\mid Y*{p,<t}=0,x*{p,t})\), with survival \(S*{p,t}=\prod*{k\le t}(1-h\_{p,k})\). This is suitable for return or recurrence windows when dates are censored. Do not mix post-event information into pre-event features.

3. **Gradient-boosted trees (proposal after baseline).** A calibrated boosted-tree classifier can capture nonlinear interactions between workload proxies, schedule context, prior status, and report text. Use monotonic or constrained features only where justified; retain a simple feature-importance/explanation view. The literature reports use of multiple ML families but emphasizes inconsistent preprocessing, feature selection, and evaluation [1].

4. **Text normalization (evidence plus proposal).** Map official reason strings into a controlled taxonomy (body region, injury/illness/rest/administrative, surgery/repair, management). Preserve the original string. A small ruleset is safer than an unvalidated medical language model; an embedding model should be a later, offline experiment with human-reviewed labels.

5. **State-space view (proposal).** Treat true participation readiness as a latent state and each official update as an observation with source reliability and time decay. This can smooth repeated updates but must never overwrite the latest official status. Display the raw status beside any smoothed score.

The systematic review shows that published predictors have included prior injury, demographics, psychological/neuromuscular measurements, workload, GPS tracking, sleep/fatigue/mood, and other sport-specific variables [2]. Those inputs are generally unavailable to a public product, so ChalkPicks should not imply it has clinical or internal team data.

## Required data inputs

- Official league/team injury reports, with raw PDF/HTML/JSON, source URL, retrieval time, report timestamp, game identifier, player identifier, team, status, reason, and “not submitted” state. NBA evidence confirms continuous updates and explicit reporting deadlines [3] [4].
- Stable player/team/game identity mapping, including trades, team changes, two-way/affiliate designations, and postponed/rescheduled games.
- Game schedule context: local start time, back-to-back flag, rest days, travel/time-zone proxy, and game date.
- Historical participation outcomes: active/inactive, minutes, starts, and role/usage, with leakage-safe cutoff timestamps.
- Optional public secondary corroboration, clearly labeled lower authority: official team announcements, league transactions, and reputable beat-report text. Never silently merge conflicting sources.
- Optional public performance context: rolling minutes/load proxies and prior absence history. Do not ingest private medical records, protected health information, biometrics, or inferred diagnoses.

## Validation and failure modes

Evaluate by sport, season, team, player cohort, and forecast horizon. Use chronological backtesting and a final forward holdout; random row splits can leak player- and report-history information. Report:

- Discrimination: ROC-AUC and especially PR-AUC for rare inactive outcomes.
- Probabilistic quality: log loss and Brier score \(\frac1N\sum_i(p_i-y_i)^2\).
- Calibration: reliability plots, calibration slope/intercept, expected calibration error, and observed versus predicted rates by probability bin.
- Decision-independent operational metrics: status-transition detection precision/recall, median update-to-capture latency, source freshness, entity-linking accuracy, and percentage of predictions available before the chosen cutoff.
- Uncertainty and subgroup checks: bootstrap confidence intervals; calibration and error rates by sport, team, injury/reason category, and player availability-history bucket.
- Data quality: duplicate rate, stale-source rate, missing report fields, unresolved names, and disagreement rate between sources.

Key failure modes are base-rate shift across seasons; league-rule/reporting-policy changes; small samples and one-team studies; label ambiguity between “available” and “fully healthy”; delayed or incomplete reports; status changes after the model cutoff; entity-resolution errors; correlated observations from the same player; and overfitting to team-specific reporting language. The literature explicitly notes heterogeneity and limited interpretability/generalizability [1], while the systematic review reports participant counts ranging from 25 to 363 in included studies and many sport-specific cohorts [2]. A model must abstain or show “insufficient evidence” when the report is stale, not submitted, contradictory, or out of distribution.

## Freshness, privacy, and safety boundaries

For game-day availability, ingest at least every 5–15 minutes during each league’s active reporting window, with an event-driven refresh where available. A practical display SLA is: show source age, last observed update, and a stale badge after 15 minutes during the active window; never call a report “live” without a timestamp. Re-run downstream features whenever a source changes, but preserve immutable historical snapshots for audit and leakage-safe backtests.

Use least-privilege access and retain only public, necessary fields. Do not collect or infer protected health information, diagnoses, treatment, genetic data, or medical recommendations. Do not present a risk score as a medical assessment. Display official status and source first, with model output secondary. The NFL’s primary health-and-safety documentation illustrates that injury data are used within medical, engineering, league, and player-association governance [5]; a public analytics product should not claim equivalent access or authority.

Do not use the system for wagering execution, trade/order placement, wallet actions, payment changes, or automated financial decisions. The product may describe analytical implications such as “projected rotation uncertainty,” but should not tell users to place a bet or execute a transaction.

## Candidate ChalkPicks Pro modules (proposals)

1. **Injury Intelligence Feed:** chronological, source-linked status cards with raw reason, normalized category, source age, and change history.
2. **Availability Timeline:** game-by-game status transitions with a cutoff selector so users can see exactly what was knowable before tipoff/kickoff.
3. **Questionable Watchlist:** ranks unresolved statuses by time-to-start, recency, historical resolution rate, and confidence; includes an abstain state.
4. **Rotation Impact Sandbox:** transparent scenario cards for “plays,” “limited,” and “out,” showing estimated minutes/role deltas and confidence intervals without execution advice.
5. **Data Quality Console:** report freshness, not-submitted flags, conflicting sources, entity-linking alerts, and ingestion latency.
6. **Model Card and Audit View:** target definition, training cutoff, sport/season coverage, calibration, subgroup metrics, known failure modes, and model version.
7. **Alert Rules:** read-only notifications for official status changes or stale/contradictory data, with deduplication and source links.

## References

[1]: https://pmc.ncbi.nlm.nih.gov/articles/PMC12575970/ "Machine learning applications in sports injury prediction: A narrative review"
[2]: https://pmc.ncbi.nlm.nih.gov/articles/PMC8046881/ "Machine learning methods in sport injury prediction and prevention: a systematic review"
[3]: https://www.nba.com/players/injury-report "NBA Injury Report: 2026-27 Season"
[4]: https://ak-static.cms.nba.com/referee/injury/Injury-Report_2026-12-03_05_00PM.pdf "NBA official timestamped injury report"
[5]: https://operations.nfl.com/game-operations-logistics/preparation-safety/health-safety "NFL Player Health & Safety"
