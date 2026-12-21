# Real-time line movement detection

## Scope and conclusion

Real-time line movement detection should be implemented as a **timestamped change-detection and attribution layer** over normalized sportsbook/exchange snapshots, not as a claim that a move predicts a result. A move is an observed change in a market’s price, point, total, availability, or status. The system should preserve the raw observation, normalize it to comparable market states, measure magnitude and persistence, and expose confidence and freshness to users. It must remain read-only: no order placement, account actions, wallet actions, or wagering execution.

## Evidence

Sportradar’s official Odds Comparison documentation says the Sport Event Change Log returns events where odds changed, including changed odds values and event changes. It identifies sportsbook/book IDs, market names, market `last_updated`, event status, scheduled time, and replacement IDs for postponed events. The same documentation specifies a 60-second cache/update frequency. [1]

Sportradar’s FAQ states that its API checks for odds changes every 60 seconds, updates when a change is found, uses UTC/ISO-8601 timestamps, and does not advance `last_updated` when no odds change is found. It also lists statuses such as `not_started`, `live`, `suspended`, `postponed`, `cancelled`, and `closed`, and distinguishes opening/current/live line fields. [2]

The Odds API documents that a market-level `last_update` is the last time its system saw odds from a bookmaker; the timestamp stops advancing when a market is suspended or closed, and the market is removed after about 15 minutes. Its historical endpoint returns the closest snapshot at or before a requested ISO-8601 time, with five-minute snapshot intervals for the documented historical feed. [3]

Betfair’s official Stream API material demonstrates an event-stream freshness contract: messages carry a publication time (`pt`), sequence/clock values (`clk`) must be stored, and heartbeat messages contain no market data. The practical implication is that a consumer must distinguish “no change” from “feed alive” and monitor sequence continuity/latency rather than treating every heartbeat as a line observation. [4]

Simon’s peer-reviewed Management Science study analyzed opening-to-closing movement for 3,681 MLB games across four sportsbooks. It evaluated forecast reliability at multiple lead times and reported non-monotonic forecast quality, including worse weekend-day start-time forecasts than forecasts 90 minutes earlier, and negatively autocorrelated changes consistent with overreaction. This is evidence that movement sequences can be studied as information signals, but it is not evidence that a single move is a reliable betting recommendation. [5]

Dmochowski’s peer-reviewed PLOS ONE paper formalizes a spread as a sportsbook proposition against a random margin and models the outcome with a CDF. It reports that NFL sportsbook spreads and totals captured 86% and 79% of the variability in median outcomes in its sample, and uses kernel-density estimation, OLS, and bootstrap intervals. These are useful modeling and validation patterns for analytics; they do not justify execution recommendations. [6]

## What the method measures

For a canonical event/market/outcome key, the detector measures the transition from a previous quote to a new quote. Quote state should include decimal or American price, point/handicap, outcome identity, bookmaker, market type, source timestamp, receipt timestamp, event status, and availability. “Line movement” should be decomposed into: (1) **price move**, such as decimal odds 1.91 to 1.83; (2) **number move**, such as a spread -3.0 to -3.5 or total 44.5 to 45.0; (3) **breadth**, the number/percentage of books moving in the same direction; (4) **velocity**, change per minute; (5) **persistence**, time until reversal or suspension; and (6) **dispersion**, disagreement among books.

A movement alert must never silently conflate a price move with a point move. A 0.5-point spread change is a different object from a price change at the same spread. It is also necessary to distinguish a true quote change from a market being removed, suspended, replaced after postponement, or remapped to a new event ID.

## Required data inputs

- Stable event identity, provider event ID, league, sport, participants, scheduled start, and event status.
- Stable market identity: market family (`moneyline`, `spread/run_line/puck_line`, `total`), period/segment, outcome/side, and point value.
- Bookmaker/exchange identity, quote source, and provider mapping version.
- Price in a canonical representation, preferably decimal plus original American/fractional representation when supplied.
- Point/handicap and over/under side where applicable.
- Provider source timestamp, receipt timestamp, request timestamp, and optional publication/sequence ID.
- Market availability flags, removal/suspension indicators, and replacement event IDs.
- Historical snapshots or append-only changes sufficient to reconstruct open/current/close states.
- Optional exchange fields: best back/lay prices, available/matched volume, ladder depth, and stream sequence/heartbeat metadata. These should be labeled exchange data, not bookmaker data.
- Event context for interpretation only: official schedule/status and final result for retrospective evaluation. Do not use post-event data in live alerts.

## Formulas and model structures

1. **Canonical decimal price and implied probability.** For decimal odds `o`, raw implied probability is `q = 1/o`. For an exhaustive market with outcomes `i`, overround is `R = Σ_i q_i - 1`; normalized market-implied probability is `p_i = q_i / Σ_j q_j`. For two-way American odds `a`, convert to decimal first: if `a > 0`, `o = 1 + a/100`; if `a < 0`, `o = 1 + 100/|a|`. These are descriptive transformations, not true probability claims.

2. **Price movement.** Use log-price movement `Δlog(o) = log(o_t) - log(o_{t-1})`, or log-implied-probability movement `Δlog(q) = log(q_t) - log(q_{t-1})`. Log changes are additive over time and avoid treating 1.80→1.70 as equivalent to 2.80→2.70 in raw-odds space.

3. **Point movement.** `Δpoint = point_t - point_{t-1}` with side-aware sign convention. Store the raw provider value and a canonical “favorable-to-side” direction separately to avoid sign errors between provider conventions.

4. **Consensus/breadth score.** For a time bucket, `breadth = (Σ_b w_b * I(direction_b = d)) / (Σ_b w_b * I(book_b observed))`, where `w_b` is a documented reliability/coverage weight or 1. Do not call this “sharp money” unless the source explicitly provides bettor-type data; most quote feeds do not.

5. **Velocity and acceleration.** `v = Δx / Δt`, `a = (v_t - v_{t-1}) / Δt`, where `x` is point, log price, or normalized implied probability. Apply minimum elapsed-time and data-quality thresholds so duplicate snapshots do not create infinite velocity.

6. **Persistence/reversal.** Define a move episode when direction remains unchanged within a tolerance. Persistence is `t_reversal - t_first_move`; reversal rate is episodes that return within tolerance within a fixed horizon divided by all episodes. This is a proposed operational definition, not a provider standard.

7. **Outlier/consensus deviation.** For a market state, `z_b = (x_b - median_b(x_b)) / MAD(x_b)`; flag an outlier only with a minimum number of books and a minimum absolute difference. Robust median/MAD is preferable to mean/standard deviation when books are stale or suspended.

8. **Sequence model proposal.** Begin with deterministic rules plus a calibrated logistic model for alert quality: `P(alert_is_material)=σ(β0 + β1|Δpoint| + β2|Δlog(q)| + β3 breadth + β4 velocity + β5 persistence - β6 stale_age - β7 suspension_flag)`. Fit only on historical snapshots with time-based splits. A hidden Markov model or change-point detector can be evaluated later, but should not obscure missingness and feed-quality issues.

9. **Outcome/forecast model boundary.** If ChalkPicks later evaluates whether movement adds predictive information, use a no-lookahead model such as `P(result | pre-move features, time-to-start, market state)` and compare it against a price-only baseline. Dmochowski’s CDF/KDE/OLS/bootstrap approach is a useful research pattern for margin/total calibration. [6]

## Validation metrics and failure modes

Validate data quality first: event/market join accuracy, duplicate rate, missing snapshot rate, timestamp skew, provider-to-receipt latency percentiles, sequence-gap rate, stale-quote rate, and percentage of alerts later invalidated by remap/suspension. Validate detector behavior with precision/recall against a manually reviewed or provider change-log event set, alert deduplication rate, median detection latency, direction accuracy of the observed change, and false-alert rate per event-hour.

For any optional predictive experiment, report Brier score, log loss, calibration error/reliability plots, ROC-AUC only as a secondary ranking metric, and bootstrap confidence intervals. Use walk-forward or date-based splits, never random splits across snapshots from the same event. Report by sport, market, bookmaker, lead-time bucket, and event-status bucket. Compare against a no-movement baseline and a last-observation baseline.

Primary failure modes are stale data misread as stability; polling latency mistaken for movement time; duplicate snapshots; provider ID remaps after postponements; market suspension/removal interpreted as a price move; crossed or impossible prices; books offering different rules/settlement terms; point and price changes occurring simultaneously; differing market periods; clock/time-zone errors; sparse books creating unstable consensus; exchange back/lay prices being compared directly with sportsbook prices; and leakage from using closing or post-event information in a live feature.

Simon’s results specifically caution against assuming forecasts improve monotonically as start time approaches and show that sequential changes may exhibit autocorrelation/overreaction in a historical MLB sample. [5] That finding should motivate monitoring and validation, not a “steam move equals pick” rule.

## Freshness requirements and privacy/safety boundaries

Freshness is provider- and product-tier-specific. The verified Sportradar change log has a 60-second cache/update contract, while The Odds API documents five-minute historical snapshots and market-level last-update semantics. [1] [2] [3] ChalkPicks should display `source_age`, `received_age`, provider name, and “last verified” time on every movement card. Proposed UI freshness bands: live/stream data under 5 seconds, near-real-time polling under 60 seconds, and stale/unknown above the provider’s documented cadence; these are product proposals, not source guarantees.

Use UTC internally and preserve both provider and receipt timestamps. Treat a feed heartbeat as liveness, not a new quote. Alert suppression should activate when source age exceeds a configured threshold, sequence gaps occur, event status is suspended/interrupted, or mapping confidence falls below threshold. Historical backfills must be labeled as snapshots and must not be presented as tick-perfect history when the provider only supplies intervals.

Privacy boundaries: ingest only licensed/public market and event data necessary for analytics; do not collect bettor identities, account credentials, payment data, device identifiers, or inferred “sharp bettor” identities. Do not claim to know wager volume or bettor intent unless a licensed source explicitly provides aggregated, permitted data. Retain raw data according to provider license and deletion terms; access-control operational logs and API credentials.

Safety boundaries: read-only display and research only. No betslip generation, order routing, exchange interaction, wallet/signing flow, account automation, deposit/withdrawal, payment or subscription changes, or personalized financial/wagering instruction. UI copy should say “observed movement,” “source age,” and “historical association” rather than “guaranteed edge,” “inside information,” or “bet now.” Add responsible-use language and a visible stale-data warning.

## Concrete ChalkPicks modules (proposals)

- **Line Movement Monitor:** filterable event/market feed showing old state, new state, point delta, price delta, breadth, source age, and status. Read-only; every card links to the underlying provider/source record.
- **Movement Timeline:** per-event chart with separate point and price series, bookmaker lanes, opening/current snapshots, suspension/removal markers, and a “data gap” overlay.
- **Consensus vs Outlier Panel:** robust median/MAD comparison across books, explicitly labeled “book disagreement,” with no unsupported sharp/public-money claim.
- **Change Log Ingestion Service:** append-only normalized observations, provider adapters, idempotency keys, mapping/replacement handling, clock-skew checks, and dead-letter records for malformed quotes.
- **Freshness and Feed Health Dashboard:** provider latency, stale-market count, sequence gaps, missingness, cache-age, and alert suppression state.
- **Movement Alert Rules (analytics only):** configurable thresholds for point movement, normalized probability movement, breadth, persistence, and reversal. Alerts should explain the rule fired and expose uncertainty.
- **Historical Movement Lab:** replay interval snapshots with a clear “historical/research” badge; evaluate detection precision, latency, reversal rate, and optional predictive baselines using walk-forward splits.
- **Read-only API/tRPC surface:** `movement.timeline`, `movement.latest`, `movement.feedHealth`, and `movement.replay`; enforce server-side provider-license constraints, auth/rate limits, and no mutation endpoints for external market actions.

## References

[1]: https://developer.sportradar.com/odds/v1/reference/oc-regular-sport-event-change-log "Sportradar Sport Event Change Log"
[2]: https://developer.sportradar.com/odds/v1/reference/oc-regular-faq "Sportradar Odds Comparison FAQs"
[3]: https://the-odds-api.com/liveapi/guides/v4/ "The Odds API V4 documentation"
[4]: https://support.developer.betfair.com/hc/en-us/articles/360000402611-Exchange-API-How-do-I-use-the-Stream-API "Betfair Exchange API Stream API"
[5]: https://pubsonline.informs.org/doi/abs/10.1287/mnsc.2022.00456 "Inefficient Forecasts at the Sportsbook: An Analysis of Real-Time Betting Line Movement"
[6]: https://pmc.ncbi.nlm.nih.gov/articles/PMC10306238/ "A statistical theory of optimal decision-making in sports betting"
