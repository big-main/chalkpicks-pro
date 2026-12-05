# Market-making and liquidity analysis for ChalkPicks Pro

## Scope and conclusion

This note treats market-making and liquidity as **read-only market diagnostics**, not as a trading or wagering system. In sports, sportsbook odds are usually dealer/quote-driven rather than a transparent central limit order book (CLOB). Therefore, ChalkPicks should avoid claiming it can observe true queue depth or bookmaker inventory unless the provider explicitly supplies those fields. The practical product objective is to estimate quote quality, disagreement, update intensity, stale-price risk, and market resiliency from timestamped odds snapshots.

The central evidence-based design rule is that displayed depth alone is not liquidity. CME’s market-data analysis says liquidity is better assessed through fill quality and price impact, because high quote-refresh rates can serve flow even when displayed top-of-book depth is low [1]. For sports odds, the analogous observable proxies are cross-book price dispersion, implied-probability spread, time-to-update, suspension/closure state, line persistence, and the movement of a consensus or reference price after new information.

## What the method measures

**Liquidity** measures how much observable market demand can be accommodated before the quoted price or implied probability changes materially. In a CLOB this includes spread, depth, price impact, execution/fill quality, order-flow imbalance, and resiliency. Foucault, Kadan, and Kandel model a limit-order market in which patient traders submit limit orders and impatient traders submit market orders; the proportion of patient traders and order-arrival rate affect spread, trading frequency, resiliency, and time to execution [2]. Those mechanisms are useful conceptual guides, but bookmaker odds feeds do not expose all of the underlying orders.

**Market-making** is the provision of two-sided liquidity around a reference price. A market maker manages adverse-selection and inventory risk while quoting a bid and ask. The Avellaneda–Stoikov framework models execution intensity as decreasing with quote distance, `lambda(delta) = A exp(-k delta)`, and makes optimal quote placement depend on volatility, risk aversion, time horizon, and inventory [3]. ChalkPicks should use this only as an explanatory model or offline diagnostic; it must not generate or route orders.

**Sports-market liquidity proxy** measures how stable and actionable a price is across books and time. For a two-sided exchange market, use best bid/ask and depth when available. For sportsbook feeds, treat each bookmaker’s displayed price as a quote, compute no-vig implied probabilities, and report the observed quote envelope and update behavior—not hidden liquidity, guaranteed fill, or executable arbitrage.

## Evidence-backed formulas and model structures

1. **American odds to raw implied probability.** For positive American odds `a`, `p_raw = 100/(a+100)`. For negative odds `a`, `p_raw = -a/(-a+100)`. For a mutually exclusive two-outcome market, a simple no-vig normalization is `p_i = p_raw_i / sum_j(p_raw_j)`. For multi-outcome markets, normalize across all outcomes. Preserve the original odds, timestamp, bookmaker, market, point, and provider status so the transformation is auditable.

2. **Quote spread in probability space.** For a two-sided market with best back/bid probability `p_bid` and best lay/ask probability `p_ask`, define `spread_p = p_ask - p_bid`. If only sportsbook prices exist, use cross-book envelope `spread_env = max_b(p_b) - min_b(p_b)` after carefully aligning side, outcome, point, and timestamp. Label this as cross-book dispersion, not a true bid–ask spread.

3. **Relative spread.** `relative_spread = (ask - bid) / ((ask + bid)/2)` in decimal odds or prices. Probability-space spread is preferable for comparing markets with different odds magnitudes.

4. **Depth-weighted mid/reference price (proposal where depth exists).** With levels `i`, prices `p_bid,i`, `p_ask,i` and displayed sizes `q_bid,i`, `q_ask,i`, use `mid = (p_bid,1 + p_ask,1)/2` and a depth-weighted reference such as `p_ref = (p_ask,1*q_bid,1 + p_bid,1*q_ask,1)/(q_bid,1+q_ask,1)`. Do not expose this when sizes are absent or provider semantics are unclear.

5. **Order-flow imbalance (CLOB only).** At the best bid/ask, a simple event-level OFI is the signed change in bid demand minus signed change in ask supply. Cont, Kukanov, and Stoikov report that short-interval price changes are mainly driven by OFI, with a linear price-impact slope inversely related to market depth [4]. A ChalkPicks implementation can calculate OFI only from a licensed event-level order-book feed with reliable add, cancel, execute, side, price, size, and sequence fields.

6. **Price impact / slippage proxy.** For an observed price move after a market update, `impact_h = |p_{t+h} - p_t|` or, in probability space, `|p_{t+h} - p_t|`. For a CLOB, estimate size-specific impact by walking levels: `VWAP(Q) - mid`. For sportsbook feeds, use a consensus move after a timestamped update as a non-execution impact proxy and call it `consensus_move_h`.

7. **Quote-update intensity.** `update_rate = count(distinct quote changes) / time`. Track separately by provider, sport, market, and pregame/live state. A high update rate with low price dispersion may indicate resilient quoting; a low update rate with large stale gaps may indicate stale data or a suspended market.

8. **Resiliency / recovery.** After a large move or suspension, define `recovery_time = time until spread/dispersion returns below a baseline percentile` or `time until a reference price receives fresh updates`. This is a proposal for product analytics, not a universal standard.

9. **Optional explanatory market-making model.** Use `lambda(delta)=A exp(-k delta)` to explain why quotes farther from a reference price are expected to execute less often [3]. Fit `A` and `k` only where actual trade/fill observations exist; sportsbook odds snapshots do not provide executions, so do not interpret fitted values as bookmaker fill probabilities.

## Required data inputs

- Stable event identity: sport, league, season, event ID, home/away or participant IDs, scheduled start and actual/live-state timestamps.
- Market identity: market key, outcome/selection, handicap/total point, period, segment, and settlement rules.
- Quote observations: bookmaker/provider, odds format, displayed odds, normalized decimal odds, implied probability, provider market status, and source timestamp.
- Timing lineage: provider `last_update`, ingestion timestamp, processing timestamp, clock offset estimate, and latency/age in milliseconds or seconds.
- Historical snapshots: append-only quote history sufficient to calculate persistence, update intensity, dispersion, and movement windows.
- Event-state context: pregame/live flag, score, period/clock where legally licensed, weather/injury/news flags only when sourced and permissioned.
- Optional exchange/CLOB fields: bid/ask, size, level, order ID or sequence, add/cancel/execute event, and trade prints. These are required for real depth and OFI; they cannot be inferred from sportsbook odds.
- Provider metadata: coverage, rate limits, licensing/redistribution rights, outage/status signals, and documented semantics for suspension and closure.

The Odds API documentation confirms that an odds response contains event, bookmaker, market, outcome, price, point, and market-level `last_update` fields. It also states that when a market is suspended or closed, its `last_update` stops advancing and the market is removed after about 15 minutes [5]. The same documentation says the scores feed updates approximately every 30 seconds for supported sports [5]. ChalkPicks should store these fields and expose data age rather than silently treating missing data as a neutral price.

## Implementation proposal for a read-only ChalkPicks service

1. Ingest provider snapshots into an immutable `odds_observation` table keyed by event, market, selection, point, provider, and observation time. Keep raw odds and normalized probability side by side.
2. Add a canonicalization layer that rejects mismatched points, periods, participant names, stale snapshots, impossible odds, and duplicate observations. Never merge markets merely because their labels look similar.
3. Build a provider-normalized view with current best/worst observed prices, median/trimmed consensus, number of active providers, age of each quote, update count, and suspension/closure status.
4. Compute liquidity proxies in probability space: cross-book dispersion, consensus move, update intensity, quote persistence, stale-age distribution, and recovery time. Use confidence labels such as `observed`, `estimated`, and `unavailable`.
5. If a licensed exchange feed is later added, keep a separate CLOB adapter and calculate true spread, depth, VWAP impact, OFI, and resiliency. Do not mix sportsbook proxy fields with exchange execution fields in one metric without an explicit type tag.
6. Present results as descriptive analytics: “quote dispersion,” “market activity,” “stale-data risk,” and “reference-price movement.” Do not present “guaranteed liquidity,” “execution probability,” “risk-free profit,” or instructions to place a wager.
7. Make every chart drillable to raw provider, timestamp, source age, market status, and transformation version. Record calculation version and provider terms for reproducibility.

## Validation metrics and failure modes

**Data-quality metrics:** event/market join rate; duplicate rate; impossible-price rate; missing-point rate; timestamp monotonicity; provider coverage; median and p95 quote age; update-gap distribution; and suspension/closure detection precision.

**Predictive/diagnostic metrics:** MAE/RMSE of short-horizon consensus-move estimates; rank correlation between dispersion/activity features and subsequent absolute movement; calibration of any probability or risk label using Brier score and log loss; precision/recall for stale-market alerts; and stability across sport, league, provider, pregame/live state, and season. Scikit-learn’s documentation identifies Brier score and log loss as strictly consistent scoring functions for probabilistic predictions, and cautions that Brier score mixes calibration, resolution, and uncertainty [6]. Report reliability diagrams or calibration curves in addition to one aggregate score.

**Operational metrics:** ingestion latency, provider/API error rate, missing-update alert latency, cache hit rate, and time from provider update to UI availability.

**Failure modes:** a sportsbook quote is not a tradable exchange bid or ask; displayed odds may be limit-, jurisdiction-, account-, or promotion-dependent; a market can be suspended while the last displayed price remains visible; provider timestamps may describe source observation rather than arrival; line moves can reflect event news rather than liquidity; sparse markets can make dispersion look extreme; correlated outcomes violate simple independent normalization; alternate lines and player props may not be directly comparable; and provider outages can create false “stability.” Treat all inferred liquidity measures as uncertain and show coverage.

CME’s analysis is a useful validation warning: top-of-book depth can decline sharply while trading volume and quote refresh increase, so depth alone can misclassify liquidity [1]. OFR research likewise reports that high-fidelity microstructure plus price data can support resiliency indicators, but its findings come from agent-based and futures/order-flow data, not sportsbook feeds [7].

## Freshness, privacy, and safety boundaries

- Pregame quote-dispersion dashboards: refresh on each provider update; target UI freshness under 60 seconds when the feed supports it, and display exact age.
- Live markets: use the provider’s documented cadence and show a hard stale threshold. The product should switch to `stale`, `suspended`, or `unavailable` rather than extrapolating a price.
- Historical research: preserve source timestamps, ingestion timestamps, timezone, and provider version. Never backfill an old quote as if it were available at the event time.
- Use only licensed/public or user-authorized provider data. Respect redistribution, retention, rate-limit, and jurisdiction terms. Do not collect sportsbook credentials, account balances, bet history, geolocation, or payment data for this module.
- No wager execution, order placement, wallet actions, deposits, withdrawals, bookmaker login automation, or payment/subscription changes are part of this topic.
- Avoid individualized financial or gambling instructions. Add responsible-use copy, age/jurisdiction gating where required, and an explanation that market-quality analytics do not guarantee outcomes or execution.
- Minimize personal data, apply access controls and audit logs, encrypt credentials/secrets, and redact user identifiers from analytics exports.

## Concrete candidate ChalkPicks modules (proposals)

1. **Liquidity Lens:** event/market card showing provider count, quote age, cross-book probability dispersion, update rate, suspension state, and confidence label.
2. **Line-Movement Resiliency:** timeline of consensus probability, update gaps, pre/post-move dispersion, and recovery time after a material move.
3. **Stale-Quote Monitor:** read-only alert when a provider’s quote age exceeds a sport/market-specific threshold or stops advancing while peers move.
4. **Market Quality Score:** transparent weighted score from freshness, provider breadth, dispersion, update intensity, and historical stability. Display components and “insufficient data” states instead of a black-box single number.
5. **CLOB Microstructure Lab:** optional exchange-feed module for true bid/ask spread, depth, OFI, price impact, and resiliency. Keep it disabled unless the data license provides event-level depth and trades.
6. **Research Replay:** replay historical snapshots with source time, provider status, and calculation version to evaluate model changes without pretending that a replay is executable.
7. **Model QA Console:** sport/league/provider slices for calibration, stale-alert precision, missing-data rates, and drift. Require minimum sample sizes before publishing comparisons.

## References

[1]: https://www.cmegroup.com/education/articles-and-reports/assessing-liquidity "CME Group, Assessing liquidity – Revisiting whether book depth is a sufficiently representative measure of market liquidity"
[2]: https://academic.oup.com/rfs/article-abstract/18/4/1171/1595760 "Foucault, Kadan, and Kandel, Limit Order Book as a Market for Liquidity"
[3]: https://arxiv.org/abs/1105.3115 "Avellaneda and Stoikov, High-frequency trading in a limit order book"
[4]: https://academic.oup.com/jfec/article/12/1/47/965758 "Cont, Kukanov, and Stoikov, The Price Impact of Order Book Events"
[5]: https://the-odds-api.com/liveapi/guides/v4/ "The Odds API, Odds API Documentation V4"
[6]: https://scikit-learn.org/stable/modules/model_evaluation.html#scoring-parameter "scikit-learn, Metrics and scoring: quantifying the quality of predictions"
[7]: https://www.financialresearch.gov/working-papers/files/OFRwp2014-09_PaddrikHayesSchererBeling_EffectsLimitOrderBookInformationLevelMarketStabilityMetrics.pdf "Office of Financial Research, Effects of Limit Order Book Information Level on Market Stability Metrics"
[8]: https://www.cmegroup.com/market-data/distributor/market-data-platform.html "CME Group, Data Directly from the Market Data Platform"
