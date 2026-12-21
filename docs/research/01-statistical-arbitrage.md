# Statistical arbitrage for ChalkPicks Pro

## Scope and conclusion

For ChalkPicks Pro, statistical arbitrage should mean a **read-only, probabilistic search for temporary or cross-market inconsistencies** in sports prices and derived probabilities. The product can rank opportunities, explain the evidence, and monitor whether discrepancies persist; it should not place wagers, route funds, connect wallets, or imply guaranteed profit. In the peer-reviewed literature, statistical arbitrage is broader than a simple two-book comparison: established frameworks include distance-based relative value, cointegration and stationary spreads, mean-reversion rules, stochastic-control portfolio weights, and other models, with profitability assessed after market frictions.[1]

Sports markets are a particularly difficult setting because apparent inefficiencies can be short-lived, league- or season-specific, and produced by small samples. A large empirical study of European football found that inefficiencies occurred in individual seasons but were not persistent or systematic across leagues; its simulations also found that apparently significant effects can arise under full efficiency.[5] Therefore, the product should label outputs as **signals, estimates, or historical diagnostics**, not as risk-free arbitrage or recommendations.

## What the method measures

A useful sports formulation compares several estimates of the same event or related event: (a) a model probability, (b) a de-vigged consensus probability, (c) each provider’s offered price, and (d) the time-series behavior of the disagreement. For a two-outcome market with decimal price `d_i`, raw implied probability is `q_i = 1/d_i`; for a mutually exclusive market, a simple no-vig normalization is `p_i = q_i / Σ_j q_j`. The discrepancy is then `edge_i = p_model - p_market`, or, when expressing a price-relative quantity, `EV_i = p_model*d_i - 1`. These are analytics quantities, not execution instructions.

A relative-value version standardizes the difference between two comparable prices or probabilities. For a spread `s_t = y_t - βx_t`, estimate `β` only on the training window, then compute `z_t = (s_t - μ_train)/σ_train`. A large absolute z-score is a candidate mean-reversion alert only when the relationship has remained stable and the out-of-sample residual behavior supports it. The finance literature distinguishes correlation from cointegration: cointegration seeks a stationary spread, while time-series approaches specify how a mean-reverting spread is modeled and acted upon.[1]

A sports-specific example is a cross-book consensus residual: after aligning event, market, side, point, and timestamp, compare one book’s de-vig probability to a robust consensus from other providers. A second example is a player-prop residual against a model or market-implied distribution, conditional on lineup status and minutes. Neither is proof that the market will converge; provider limits, stale feeds, suspended markets, settlement rules, and unobserved information can invalidate the comparison.

## Model structures and formulas

**Baseline probability conversion (evidence-backed implementation convention).** Convert prices to decimal odds, compute raw implied probabilities, and normalize within a complete mutually exclusive market. For American odds `a > 0`, `d = 1+a/100`; for `a < 0`, `d = 1+100/|a|`; then `q=1/d`. For a market with outcomes `1..K`, `p_no_vig,k=q_k/Σq_j`. Preserve the original prices, timestamp, provider, and market key so normalization is auditable. The odds provider documentation exposes bookmaker, market, outcome, price, point, and update timestamps in its response schema.[3]

**Model-versus-market residual.** Let `p_model,k,t` be a calibrated model probability and `p_mkt,k,t` the de-vig consensus. Define `r_k,t = p_model,k,t - p_mkt,k,t`. Rank by absolute residual, but show uncertainty, sample size, market completeness, and data age beside the rank. A shrinkage version is `p_shrunk = λ p_model + (1-λ)p_mkt`, where `λ` is selected only on training data or via a documented hierarchical model.

**Spread/cointegration diagnostic.** For comparable series `x_t` and `y_t`, fit `y_t = α + βx_t + ε_t` on a rolling training window. Test whether `ε_t` is stationary, estimate half-life from an AR(1) model `ε_t = φ ε_{t-1}+u_t` with `half_life = -ln(2)/ln(φ)` when `0<φ<1`, and calculate the current z-score. The survey identifies cointegration testing, stationary spreads, and time-series mean-reversion as distinct components of pairs-trading research.[1] In ChalkPicks, this should be a diagnostic panel and alert, not an automated action.

**Short-horizon line-movement model.** For a price or de-vig probability series, calculate signed change over fixed horizons, provider dispersion, and time-to-start. A robust implementation uses median and median absolute deviation rather than a single provider. Add a freshness penalty such as `score = residual × exp(-age_minutes/τ)`; `τ` is a product parameter to be backtested and displayed, not a universal constant.

**Event-level dependence.** Do not multiply leg probabilities as independent unless independence is defensible. For related markets, estimate a joint model or report that the joint probability is unknown. Correlation adjustments should be estimated from historical data with leakage controls, not inserted as a fixed marketing uplift.

## Required inputs and data contract

At minimum, store:

- Stable event ID, sport, league, season, home/away or participant IDs, scheduled start, status, and settlement/result metadata.
- Canonical market ID, market family, side/outcome, point/line, period, player/team identifier, and market suspension/void status.
- Provider/bookmaker identifier, price format, price, last-update timestamp, ingestion timestamp, source response ID, and raw payload hash.
- Historical snapshots at a known cadence. The Odds API states that featured-market history begins in June 2020, with ten-minute snapshots initially and five-minute snapshots from September 2022; additional markets such as player props are available from May 2023 at five-minute intervals.[4]
- Model features available strictly before the prediction timestamp: team/player form, injuries and lineup status, rest/travel, weather where relevant, pace/usage, and league-specific context. Keep feature publication time and source provenance.
- Outcomes and closing/reference prices for evaluation. Keep a separate immutable evaluation table so later corrections do not rewrite the original information set.

The provider’s historical endpoint returns the closest snapshot equal to or earlier than the requested ISO-8601 time, plus previous and next timestamps; event-level historical odds expose bookmaker and market update times.[3] This makes “as-of” reconstruction possible, but the product must not silently treat a five-minute snapshot as tick-level truth.

## Validation metrics and failure modes

Evaluate both the **probability model** and the **signal detector**. For probabilities, use log loss/ignorance, multiclass Brier score, calibration curves or reliability diagrams, calibration intercept/slope, and sharpness. The football-forecast literature defines Brier as `Σ_i(p_i-o_i)^2`, ranked probability score for ordered outcomes, and ignorance as `-log2(p(Y))`; it emphasizes that proper scores reward honest probabilities, while the relative merits of RPS versus Brier/ignorance depend on the task.[6]

For discrepancy detection, report precision/recall of alerts against a predeclared convergence or reference-price event, alert hit rate by magnitude bucket, median time-to-resolution, false-alert rate, coverage, provider disagreement, and stability by sport, league, market, season, and time-to-start bucket. If a hypothetical return series is shown for research, use net-of-assumed-friction returns, turnover, drawdown, volatility, and confidence intervals; never present it as realized performance.

Use chronological rolling or walk-forward evaluation. Reserve a final untouched period. Log every feature, threshold, model version, and candidate tried. Backtest overfitting is a central risk: Bailey et al. propose combinatorially symmetric cross-validation (CSCV) to estimate the probability that a selected backtest is overfit, noting that ordinary holdout methods can be unreliable for investment simulations.[2] Adapt the principle to sports by tracking all tried signals and using embargoed time splits around games and lineup announcements.

Main failure modes are stale or asynchronous feeds; wrong event/participant mapping; comparing different rules, periods, or settlement conventions; vig and limits mistaken for mispricing; duplicated snapshots; survivorship and selection bias; leakage from closing lines, post-announcement injuries, or corrected feeds; multiple testing; regime changes; nonstationarity; low sample sizes; correlated alerts counted as independent; and provider outages. The football market-efficiency study specifically warns that small samples and single-season findings can create apparently significant but nonpersistent effects.[5]

## Freshness, privacy, and safety boundaries

Freshness is part of the signal. Show source age, provider last update, ingestion delay, snapshot cadence, and game start countdown. Suppress or badge stale records, suspended markets, missing counterparties, and any comparison whose timestamps differ beyond a configured tolerance. For live markets, use event-driven updates where contractually allowed; for historical research, retain the original snapshot cadence and never interpolate prices without labeling the interpolation.

Use only lawfully obtained, contract-compliant provider data. Minimize personal data: player information should be limited to public, relevant sports facts; do not ingest private medical records, precise personal location, protected health information, or user financial/bank data. Treat injury/news feeds as potentially sensitive and respect provider licensing, retention, and display restrictions. Do not expose user-level wagering history or infer vulnerable behavior for targeting.

The module must be read-only: no sportsbook login, bet placement, exchange order, wallet, custody, transfer, payment, or bankroll action. Use neutral language such as “model-market discrepancy,” “historical signal,” and “requires verification.” Include uncertainty, data age, sample size, and a prominent no-guarantee disclaimer. Do not personalize stake sizing or tell a user to wager. Any future execution feature would require a separate product, legal, responsible-gaming, security, and user-consent review; it is out of scope here.

## Concrete ChalkPicks modules (proposals)

1. **StatArb Monitor:** ranked model-versus-consensus residuals with sport/league/market filters, timestamp age, provider count, vig estimate, confidence band, and “data quality” status.
2. **Cross-Provider Discrepancy Matrix:** aligned event/market/side grid showing price dispersion, no-vig probabilities, missing books, and stale/suspended sources; read-only links to the source record.
3. **Mean-Reversion Diagnostics:** rolling spread, z-score, stationarity result, half-life estimate, regime-break flag, and out-of-sample history. Label as research diagnostics rather than a trade signal.
4. **Market Efficiency and Calibration Lab:** reliability diagrams, Brier/log-loss/ignorance, calibration slope/intercept, closing-line comparison, and breakdowns by season, league, and probability bucket.
5. **Signal Backtest Audit:** walk-forward results, leakage checklist, candidate-count ledger, CSCV/PBO-style overfit warning, confidence intervals, and an immutable model/data version.
6. **Freshness and Data Health Center:** feed latency, snapshot gaps, mapping conflicts, stale-market suppression, provider uptime, and correction history.
7. **Explainable Alert Detail:** plain-language explanation of the residual, inputs used, what could invalidate it, and a “not a guarantee / not execution” safety banner.

These modules are product proposals derived from the evidence and ChalkPicks’ existing read-only odds-analysis architecture; they are not claims that a profitable arbitrage opportunity exists.

## References

[1]: https://onlinelibrary.wiley.com/doi/abs/10.1111/joes.12153 "Statistical Arbitrage Pairs Trading Strategies: Review and Outlook"
[2]: https://escholarship.org/uc/item/4w1110bb "The Probability of Backtest Overfitting"
[3]: https://the-odds-api.com/liveapi/guides/v4/ "The Odds API v4 Documentation"
[4]: https://the-odds-api.com/historical-odds-data/ "The Odds API Historical Odds Data"
[5]: https://journals.sagepub.com/doi/abs/10.1177/15270025231204997 "Are Betting Markets Inefficient? Evidence from Simulations and Real Data"
[6]: https://arxiv.org/pdf/1908.08980 "Evaluating Probabilistic Forecasts of Football Matches: The Case Against the Ranked Probability Score"
