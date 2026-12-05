# Closing Line Value (CLV)

## What it measures

Closing line value (CLV) is a retrospective comparison between the price/line recorded for a hypothetical or user-entered position at decision time and a defined market closing reference. For prices, the cleanest comparison is in implied-probability or log-price space; for spreads and totals, it is usually a line difference plus a price comparison. CLV is a market-quality and decision-quality diagnostic, not an outcome forecast and not a guarantee of profit. Academic work treats opening-to-closing line movement as a way to study market forecasts and efficiency, but finds that sportsbook forecasts can be non-monotonic near start time and can show overreaction or other inefficiencies [1] [2].

For ChalkPicks, the closing reference must be defined per sport, market, book/exchange, and timestamp rule. A "close" should mean the last valid pre-event quote in the selected reference market, not an arbitrary last API snapshot. If the source only has periodic snapshots, the system should disclose that it is an observed snapshot close and quantify the timing gap.

## Evidence

- A peer-reviewed Management Science study used detailed opening-to-closing movement for 3,681 MLB games across four sportsbooks. It reports mostly reliable forecasts, but not monotonic improvement as games approach start time, and documents negative autocorrelation/overreaction in some line sequences [1]. This supports using CLV as a benchmark while avoiding a claim that every late move improves information quality.
- A Journal of Finance study finds momentum in a large set of liquid betting contracts and says returns did not overcome transaction costs, showing that apparent price patterns are not automatically actionable or economically exploitable [2].
- Whelan's peer-reviewed market-efficiency analysis explains that inverse decimal odds include bookmaker margin. For probability comparisons, normalize inverse odds across mutually exclusive outcomes; otherwise the implied probabilities do not sum to one and can bias interpretation [3].
- Dmochowski's peer-reviewed PLOS ONE analysis frames sportsbook spreads/totals as propositions against an outcome distribution, recommends quantile-oriented modeling for spread/total decisions, and reports an NFL analysis of 5,412 regular-season games from 2002–2022 [4]. This is relevant to line-based CLV, but it is not evidence that CLV alone predicts profit.
- The Odds API documents that its historical data are snapshots: featured markets are available from June 2020, at 10-minute intervals initially and 5-minute intervals from September 2022; additional markets such as player props are available from May 2023 at 5-minute intervals. Its historical endpoint returns the closest snapshot at or before the requested timestamp plus previous/next timestamps [5].
- Betfair's official historical-data documentation describes time-stamped exchange price and market data and market settlements, supporting an exchange-specific closing benchmark when exchange data are licensed and available [6].

## Formulas and model structures

### Price-based CLV

Convert American odds `a` to decimal odds `d`:

- `d = 1 + a/100` for `a > 0`.
- `d = 1 + 100/abs(a)` for `a < 0`.

Raw implied probability is `q = 1/d`. For a two-way market, remove overround using normalized probabilities:

`p_i^fair = (1/d_i) / sum_j(1/d_j)`.

For a selected outcome, a practical probability CLV is:

`CLV_prob = p_close^fair - p_entry^fair`.

A return-equivalent price CLV is:

`CLV_log = log(d_entry) - log(d_close)` for a back position on the same outcome.

Positive `CLV_log` means the entry price was better than the close. The sign convention must be shown in the UI and unit-tested. For exchange quotes, use the selected side's executable price and disclose whether commission, spread, and available size are included. Do not mix a sportsbook price with an exchange close without labeling the benchmark.

### Spread and total CLV

For a spread or total, store both the point/total and the price. Report:

- `line_CLV = signed(line_entry - line_close)` where the sign is defined relative to the selected team/side; for totals, define higher/lower carefully.
- `price_CLV = p_close^fair - p_entry^fair` or the log-price version above.

A half-point move can matter more than a price tick, so ChalkPicks should not collapse spread CLV to price-only CLV. For alternate lines and player props, compare only identical market keys, participant, period, line value, and settlement rules.

### Consensus close

A proposal for a robust reference is a time-aligned consensus close: select eligible books/exchange feeds, remove vig within each mutually exclusive market, then use a documented median or liquidity-weighted median of fair probabilities. This is a ChalkPicks design proposal, not a fact established by the cited sources. Keep the per-source close as well as the consensus so users can inspect dispersion and stale-feed risk.

### Quantile-aware extension

For spreads/totals, a model can estimate the conditional distribution of margin or total and compare the posted line to predicted quantiles. Quantile loss for level `tau` is `rho_tau(u) = u*(tau - I[u < 0])`, where `u = y - prediction`. This follows the decision framing in [4]. It is an optional modeling layer, not required to compute CLV.

## Required data inputs

1. Stable event identity, sport/league, participants, scheduled start time, and actual start/settlement time if changed.
2. Canonical market identity: market type, period, side/outcome, line/point, rules, and void/postponement status.
3. Source identity: sportsbook or exchange, region, feed/vendor, quote type (back/lay or displayed price), and any commission/limit metadata available.
4. Entry observation: timestamp in UTC, source timestamp and ingestion timestamp, odds, line, and whether it was a user-entered hypothetical observation or a published ChalkPicks pick.
5. Closing observation: exact source timestamp, ingestion timestamp, odds/line, and close-selection rule. Store the requested timestamp, returned snapshot timestamp, and gap when using snapshot APIs.
6. Outcome/settlement data for post-hoc validation, kept separate from the real-time CLV calculation to prevent leakage.
7. Data-quality flags: stale quote, missing side, crossed/inconsistent market, duplicate event, suspended market, feed outage, unverified close, and material schedule change.

## Validation metrics and failure modes

Use pre-registered, time-split evaluation. Report median and mean CLV, percentage positive CLV, confidence intervals via clustered bootstrap by event, and distributions by sport, market, source, entry-to-close horizon, and price/line bucket. Do not report only the mean: a few large moves can dominate it.

For any probability model or no-vig conversion, report calibration curves, reliability error, Brier score `mean((p_i-y_i)^2)`, log loss `-mean(y_i log p_i + (1-y_i)log(1-p_i))`, and a baseline comparison such as consensus close or league base rate. For spread/total models, add MAE/RMSE, pinball loss by quantile, and coverage of predicted intervals. Track close-to-outcome residuals separately from entry-to-close CLV.

Key failure modes are: using the wrong close definition; comparing different market rules or line values; timestamp drift and timezone errors; snapshot gaps that miss the true final quote; stale or suspended quotes; survivorship bias from retaining only markets with a known close; look-ahead leakage from using post-entry information; double-counting correlated books; ignoring vig or exchange commission; mixing displayed and executable prices; market relisting/reopening after injury or lineup news; and treating CLV as proof of positive expected value. The academic evidence on non-monotonic late movement [1] and the warning that unnormalized inverse odds are not probabilities [3] are especially important safeguards.

## Freshness and boundaries

For live display, refresh source odds according to provider limits and show `as_of` plus age. A five-minute historical snapshot cadence does not justify claiming second-level precision [5]. Freeze a close only after the event's documented pre-start cutoff and retain the source quote used. If no reliable close exists, label CLV `unavailable` rather than imputing one.

Privacy and safety boundaries: collect only data needed for analytics; do not store sportsbook credentials, payment data, wallet keys, or private betting-account history. Keep user-entered hypothetical positions separate from execution or transaction records. The product should be read-only: no bet placement, account linking, wallet actions, trading, or payment changes. Present CLV as educational analytics with uncertainty, source attribution, and data freshness. Avoid personalized financial claims, guaranteed-win language, or instructions to chase losses. Use age/jurisdiction disclosures appropriate to the product's operating context.

## Candidate ChalkPicks modules (proposals)

- **CLV Monitor:** read-only cards for each published pick showing entry line, selected close, source, timestamp gap, price CLV, line CLV, and a confidence/data-quality badge.
- **Pick Quality Dashboard:** rolling and season-to-date CLV summaries by sport, market, source, and entry horizon, with event-clustered intervals and a clear sample-size threshold.
- **Consensus Close Explorer:** compare each book's final observed fair probability with the consensus close, show dispersion, and flag stale or missing sources.
- **Line-Movement Timeline:** event-level chart of timestamped quotes from entry to close, with news/suspension markers when available; read-only and historical.
- **Calibration & Benchmark Lab:** compare ChalkPicks probabilities with consensus-close probabilities and base-rate baselines using Brier, log loss, reliability plots, and quantile coverage.
- **Data Integrity Console:** internal/admin view for quote freshness, snapshot gaps, duplicate markets, unresolved event mappings, and invalid close definitions.
- **Public CLV explainer:** a free educational page that explains that CLV measures price movement relative to a stated close and does not guarantee a win or profit.

## References

[1]: https://pubsonline.informs.org/doi/abs/10.1287/mnsc.2022.00456 "Inefficient Forecasts at the Sportsbook: An Analysis of Real-Time Betting Line Movement"
[2]: https://onlinelibrary.wiley.com/doi/abs/10.1111/jofi.13082 "Asset Pricing and Sports Betting"
[3]: https://www.sciencedirect.com/science/article/pii/S2773161824000193 "Comparing two methods for testing the efficiency of sports betting markets"
[4]: https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0287601 "A statistical theory of optimal decision-making in sports betting"
[5]: https://the-odds-api.com/historical-odds-data/ "Historical Odds Data"
[6]: https://developer.betfair.com/historical-data-services-api/ "Exchange Historical Data Services API"
