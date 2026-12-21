# Prediction-market inefficiencies

## Scope

This note covers prediction-market inefficiencies as a **read-only sports analytics** capability for ChalkPicks Pro. It does not recommend trades, wagering execution, wallet actions, or payment changes. Statements marked **Evidence** are supported by the cited sources. Statements marked **Proposal** are product designs inferred from that evidence.

## What the method measures

**Evidence.** Binary prediction-market prices are commonly interpreted as probabilities: Kalshi explains that a 70-cent Yes contract represents a 70% market-assigned probability, while Polymarket documents that share prices lie between $0 and $1 and directly represent the market’s belief in the outcome probability [1] [2]. A price is not automatically an executable price: Polymarket displays the bid-ask midpoint when the spread is at most $0.10, but a buyer pays the ask and a seller receives the bid [2].

For ChalkPicks, an inefficiency is therefore a statistically defensible gap between a market-implied probability and a separately estimated, properly calibrated reference probability, after accounting for spread, depth, fees where known, stale quotes, contract rules, and the time remaining to resolution. The product should call this a **diagnostic discrepancy**, not a guaranteed edge.

Useful subtypes are:

- **Calibration gap:** contracts quoted near probability `p` resolve at a frequency materially different from `p` in a matched historical sample.
- **Cross-market discrepancy:** two economically equivalent or closely linked contracts imply inconsistent probabilities after mapping their rules and settlement times.
- **Cross-source discrepancy:** a prediction-market probability differs from a consensus or model probability built from sportsbook prices, team/player data, or official game-state information.
- **Microstructure signal:** the displayed midpoint, best bid, best ask, spread, depth, imbalance, or recent price movement contains information about liquidity and disagreement. It is not itself evidence of mispricing.
- **Time-to-expiry effect:** prices can be less calibrated farther from expiry. Page and Clemen find that prediction markets are reasonably calibrated near expiration but exhibit bias farther in the future, including a favorite/longshot-style tendency [6].

## Evidence and practical interpretation

Kalshi’s public API documentation says that market and order-book responses can lag the exchange by several seconds, filtered listings can lag longer, and WebSockets are preferred when current prices or state are needed [3]. Polymarket provides historical price retrieval by asset ID with Unix start/end timestamps, aggregation interval, and fidelity controls [7]. These are sufficient building blocks for a read-only time-aligned market monitor, subject to provider terms and rate limits.

Kalshi’s rules documentation states that each market has its own resolution criteria and verification source, and that an open or undetermined market does not imply that the resolution criteria have or have not been met [5]. A sports analytics system must therefore ingest and preserve the exact contract text, rules, outcome source, cutoff time, postponement policy, and void/unknown state. A final score alone is not always enough to determine settlement.

The strongest directly relevant empirical evidence is calibration research. Walsh and Joshi compare models selected for accuracy against models selected for calibration in an NBA betting simulation. Their paper uses classwise expected calibration error and reports that the calibration-driven system had lower classwise-ECE (4.46% versus 5.03%) and much higher simulated ROI in that experiment, while warning that raw accuracy is not the right sole selection criterion [4]. The result is evidence for measuring calibration; it is not a promise of future returns.

Page and Clemen define calibration as the condition that, among contracts priced at `p`, the event occurs with frequency `p`. Their theoretical and empirical analysis finds that time to expiration affects calibration and that long-horizon prices can show systematic bias [6]. This supports stratifying all ChalkPicks analyses by time-to-expiry rather than pooling pregame and near-start prices.

Dmochowski’s PLOS ONE framework formalizes expected profit as a function of an outcome distribution and the quoted proposition. For a spread, if `m` is the realized margin, `s` is the quoted spread, and `phi_h` and `phi_v` are net payouts, expected unit profit is `E[pi | home] = phi_h - F_m(s)(1 + phi_h)` and `E[pi | visitor] = F_m(s)(1 + phi_v) - 1` [8]. For a read-only product, these formulas are best used to explain how a probability or distribution maps to a market quote, not to generate execution instructions.

## Model structures and formulas

1. **Implied probability.** For a binary Yes contract priced in dollars, `p_market = price`. For a sportsbook American price `a`, use `p_raw = 100/(a+100)` when `a > 0`, and `p_raw = -a/(-a+100)` when `a < 0`. For a two-sided book, remove vig with `p_no_vig,i = p_raw,i / sum_j(p_raw,j)`. Keep the market source, timestamp, side, and whether the input is bid, ask, midpoint, or last trade.

2. **Tradable range rather than point estimate.** Use `p_bid`, `p_ask`, and `p_mid = (p_bid+p_ask)/2` where both sides exist. Report a model probability interval `[p_low,p_high]` and an uncertainty-aware discrepancy such as `gap_mid = p_model - p_mid`, plus conservative gaps against the executable side: `p_model - p_ask` for a Yes purchase analogue and `p_bid - p_model` for a Yes sale analogue. This is an analytics convention, not a trading instruction.

3. **Expected value diagnostic.** For a binary contract with unit payout and price `c`, `EV = p_model - c` before fees and execution effects. If a fee schedule is available, subtract the fee in the same units; otherwise label EV as pre-fee. Do not display this as a call to buy or sell.

4. **Calibration curve.** Bin predictions into probability bins `B_j`. For each bin, `calibration_gap_j = mean(y | B_j) - mean(p | B_j)`, where `y` is the resolved outcome. Reliability diagrams should include sample counts and confidence intervals. The classwise-ECE form used by Walsh and Joshi is `ECE = sum_j (|B_j|/n) * |frequency_j - mean_probability_j|` for the binary positive class [4].

5. **Proper scoring rules.** Log loss: `-(1/n) * sum_i [y_i log(p_i) + (1-y_i) log(1-p_i)]`. Brier score: `(1/n) * sum_i (p_i-y_i)^2`. Lower is better. Compare market prices, the ChalkPicks model, and simple baselines on the same timestamp and contract universe.

6. **Market microstructure.** Track spread `ask-bid`, midpoint, depth at fixed probability bands, quote age, number of updates, volume if available, and order-book imbalance `I=(V_bid-V_ask)/(V_bid+V_ask)`. Treat imbalance as descriptive unless it survives out-of-sample testing and controls for liquidity, time-to-expiry, news, and source latency.

7. **Time-to-expiry conditioning.** Fit separate calibration curves or include `log(time_to_expiry)` and interactions with market probability. A practical parametric form is `logit(p_resolved) = alpha + beta*logit(p_market) + gamma*log(time_to_expiry) + delta*logit(p_market)*log(time_to_expiry)`, with regularization and sport/market-type effects. This is a proposal inspired by the time-dependent calibration evidence, not a validated ChalkPicks model.

8. **Sports reference model.** For moneyline outcomes, use a calibrated probabilistic classifier or rating model with only information available at the recorded quote timestamp. For spreads/totals, use a distributional or quantile model; Dmochowski argues that quantiles can be more decision-relevant than a mean when the proposition is a spread or total [8]. Candidate models include logistic regression, Elo/Glicko-style ratings, gradient-boosted trees with calibration, and hierarchical Bayesian team/player models.

## Required data inputs

- Contract ID, title, full rules text, market type, outcome labels, resolution source, event/game ID, open/close/resolution timestamps, and void/postponement status.
- Timestamped bid, ask, midpoint, last trade where available, quote age, depth, volume, and order-book snapshots. Kalshi’s public documentation exposes series, events, markets, and order books without authentication, but warns about short caching delays [3]. Polymarket’s price-history endpoint supports timestamp filters, intervals, and fidelity [7].
- Official or licensed sports schedule, event status, final result, period scores, and relevant lineup/injury/player availability fields. MLB’s official Stats API is a candidate source for MLB game and outcome data [9]; equivalent official or licensed feeds should be used for NBA, NFL, and other covered sports.
- Timestamped sportsbook consensus or exchange reference prices, with bookmaker/source identity, market type, odds, line, and whether the quote is opening, current, or closing.
- Model features available before each prediction timestamp: team strength, rest, travel, injuries/lineups, weather where relevant, starting pitcher/quarterback, and recent performance. Store feature provenance and publication timestamp to prevent look-ahead leakage.
- Provider metadata: API response time, ingestion time, source timestamp, timezone, schema version, and missing-data reason.

## Validation metrics and failure modes

Use walk-forward or rolling-origin evaluation by event date. Never let a resolved game, later injury report, closing line, or post-game correction enter an earlier prediction snapshot. Report Brier score, log loss, classwise-ECE, reliability slope/intercept, calibration by probability decile, ROC-AUC only as a secondary discrimination metric, and sample size per bin. For diagnostic discrepancies, report coverage, mean absolute gap, confidence intervals, persistence after the next quote update, and performance separately by sport, market type, liquidity tier, and time-to-expiry.

Important failure modes include thin books and wide spreads; stale or cached quotes; midpoint prices that cannot be transacted at; last-trade bias; market selection and survivorship bias; multiple testing across many contracts; leakage from closing lines or late lineup news; mismatched contract definitions; incorrect settlement-source mapping; postponed or suspended games; correlated markets counted as independent; non-stationary rules, fees, and participant mix; and model calibration drift. A market that looks inefficient may instead be reacting to new information, reflecting a different settlement definition, or containing too little data for inference.

The product should require minimum observations before publishing a calibration claim, use bootstrap or block-bootstrap intervals where appropriate, and mark results as exploratory when the sample is small. Do not rank “best inefficiencies” by simulated profit alone.

## Freshness and privacy/safety boundaries

**Proposal.** Use REST polling for discovery/reference data and WebSockets or the provider’s live stream for current state where permitted, following Kalshi’s documented distinction [3]. For a live dashboard, target sub-minute quote freshness during the final hours before a game, with visible `as_of` timestamps and a stale-data badge after a configurable threshold. For research/backfills, minute-level or coarser bars can be adequate if the analysis explicitly studies that horizon. Reconcile late corrections and retain immutable raw snapshots.

Use only public, licensed, or user-authorized data. Do not ingest private account, wallet, order, payment, or identity data for this module. Do not expose personal information about market participants. Do not create order-placement, wallet-connection, deposit/withdrawal, payment, or automated execution paths. Present uncertainty, source timestamps, settlement rules, and a clear “informational analytics only” notice. Avoid language such as “guaranteed,” “risk-free,” or “place this trade.”

## Concrete ChalkPicks modules

1. **Prediction Market Monitor (public/read-only).** Search sports contracts by league, game, market type, and resolution date. Show Yes/No probability, bid, ask, midpoint, spread, depth, source timestamp, quote age, and rules link.

2. **Market-vs-Model Diagnostic.** Compare an internally calibrated game model with the market probability. Display the gap, uncertainty interval, historical calibration bucket, and “insufficient evidence” state. Do not render buy/sell actions.

3. **Cross-Market Consistency Dashboard.** Detect related contracts whose implied probabilities conflict after matching event, time, and settlement definitions. Require manual rule confirmation before labeling a pair comparable.

4. **Calibration Lab.** Reliability diagrams, Brier/log-loss/ECE comparisons, rolling calibration drift, sample counts, confidence intervals, and slices by sport, provider, liquidity, probability range, and time-to-expiry.

5. **Order-Book Health Panel.** Spread, quote age, depth bands, update rate, imbalance, and stale-data warnings. This is a liquidity-quality tool, not an execution interface.

6. **Historical Inefficiency Explorer.** Replay timestamped market prices against official outcomes and model snapshots. Support filters for pregame windows and settlement status, with leakage-safe walk-forward evaluation.

7. **Contract Rules and Settlement Card.** Preserve the provider’s rules URL, outcome source, cutoff, postponement/void logic, and current resolution state. This should be mandatory before any discrepancy is shown.

8. **Research Export/API.** Export read-only normalized observations with source, timestamp, contract version, feature availability timestamp, and evaluation label. Exclude account, wallet, payment, and execution fields.

## References

[1]: https://help.kalshi.com/en/articles/13823836-how-are-prices-determined "Kalshi: How are prices determined?"
[2]: https://docs.polymarket.com/concepts/prices-orderbook "Polymarket: Prices & Orderbook"
[3]: https://docs.kalshi.com/getting_started/quick_start_market_data "Kalshi: Quick Start Market Data"
[4]: https://www.sciencedirect.com/science/article/pii/S266682702400015X "Walsh and Joshi: Machine learning for sports betting—model selection based on accuracy or calibration"
[5]: https://help.kalshi.com/en/articles/13823822-market-rules "Kalshi: Market Rules"
[6]: https://people.duke.edu/~clemen/bio/Published%20Papers/45.PredictionMarkets-Page%26Clemen-EJ-2013.pdf "Page and Clemen: Do Prediction Markets Produce Well-Calibrated Probability Forecasts?"
[7]: https://docs.polymarket.com/api-reference/markets/get-prices-history "Polymarket CLOB API: Get prices history"
[8]: https://pmc.ncbi.nlm.nih.gov/articles/PMC10306238/ "Dmochowski: A statistical theory of optimal decision-making in sports betting"
[9]: https://statsapi.mlb.com/docs/ "MLB Stats API documentation"
