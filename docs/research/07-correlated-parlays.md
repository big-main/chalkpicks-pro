# Correlated parlay modeling

**Topic ID:** `07-correlated-parlays`  
**Scope:** Read-only sports analytics for ChalkPicks Pro. This note does not recommend wagering execution, trading, wallet actions, or payment changes.

## What the method measures

A parlay requires every leg to occur. If leg outcomes are represented by indicators \(X_1,\ldots,X_k\), the relevant quantity is the joint hit probability:

\[
P(\text{all legs win})=P(X_1=1,\ldots,X_k=1).
\]

The independence shortcut is \(\prod_i P(X_i=1)\). It is valid only when the legs are independent. Same-game legs commonly share latent drivers such as pace, game environment, team success, player opportunity, and injury/role changes. The conditional relationship can be positive or negative. Therefore, ChalkPicks should report the modelled joint probability and an uncertainty/risk flag, not silently multiply marginal probabilities.

**Evidence:** A peer-reviewed study of college football found that favorites covering the spread were more likely to coincide with game totals going over, and identified this as a correlated-parlay structure. The authors used 2005–2015 longitudinal data and noted that sportsbooks often restrict some same-game combinations. [1] A sportsbook's public explanation likewise states that same-game legs are statistically linked, so its combined price differs from multiplying single-leg prices; it gives quarterback passing yards and game total over as a positive-correlation example and notes that some markets are excluded when the operator cannot reliably price the relationship. [2]

**Evidence:** A peer-reviewed International Journal of Forecasting paper constructs a bivariate score distribution with dependent marginals using a copula. It reports calibration curves and rolling out-of-sample evaluation, and explains that a copula can represent positive or negative dependence rather than assuming independent team scores. [3]

## Important formulas and model structures

### Baseline diagnostics

For two binary legs, the joint probability can be written as:

\[
P(X=1,Y=1)=P(X=1)P(Y=1)+\operatorname{Cov}(X,Y).
\]

For Bernoulli outcomes, the Pearson/phi correlation is:

\[
\phi=\frac{P\_{11}-p_Xp_Y}{\sqrt{p_X(1-p_X)p_Y(1-p_Y)}},
\]

where \(P\_{11}=P(X=1,Y=1)\). This is useful as a diagnostic, but it is not sufficient for pricing or ranking because correlation is not a complete joint distribution and can be unstable for rare legs.

A useful product diagnostic is the **dependence multiplier**:

\[
D=\frac{P(X_1=1,\ldots,X_k=1)}{\prod_i P(X_i=1)}.
\]

\(D>1\) indicates positive dependence relative to independence; \(D<1\) indicates negative dependence. Treat this as a descriptive model output, not a claim that a user has an exploitable edge.

### Conditional simulation / latent-factor model

A practical first production model is a conditional latent-factor simulator. Let \(Z\) contain shared game-state factors (pace, total scoring environment, team strength, weather/venue where relevant, role/opportunity, and availability). For leg \(i\):

\[
p_i(Z)=P(X_i=1\mid Z),\qquad
P(\text{all win})=E_Z\left[\prod_i p_i(Z)\right].
\]

Estimate the expectation by Monte Carlo draws from the point-in-time predictive distribution of \(Z\). This structure is interpretable: shared factors induce dependence while conditional residuals can remain approximately independent. It also supports player props, team markets, and cross-market combinations without hard-coding a single pairwise correlation matrix.

### Copula model

For continuous or count outcomes, estimate marginal CDFs \(F_i\), then couple them with a copula \(C\):

\[
P(Y_1\le y_1,\ldots,Y_k\le y_k)=C(F_1(y_1),\ldots,F_k(y_k);\theta).
\]

Threshold legs are evaluated as joint events, e.g. \(P(Y_1>t_1,Y_2>t_2)\). A Gaussian copula is a possible model for a latent multivariate normal dependence structure; a t-copula can provide heavier joint tails. For football scores, the verified literature used a Frank copula with dependent count marginals and compared it with independent alternatives. [3]

### Multivariate count / score model

For a game, model home and away scores jointly, then derive event probabilities by summing score cells:

\[
P(\text{home win and total over }t)=\sum\_{h-a>0,\ h+a>t}P(H=h,A=a).
\]

Possible marginals include Poisson, negative binomial, or Weibull renewal/count processes. The choice must be sport- and league-specific. The cited football study used a Weibull count process and a copula, and reported improved fit relative to several alternatives in its setting. [3]

### Market-implied comparison (read-only)

If a provider supplies single-leg decimal prices \(o*i\), the naive independent implied joint probability is \(\prod_i 1/o_i\) before accounting for vig. If a provider supplies a direct SGP quote \(o*{SGP}\), the quote-implied probability is \(1/o\_{SGP}\), still containing the provider's margin and rules. The difference between a model joint probability and a quote-implied probability can be displayed as a **model-vs-market diagnostic**, with an explicit vig/coverage caveat. It must not be presented as an instruction to place a wager.

## Required data inputs

1. **Canonical event and market identity:** league, season, event ID, start time, teams, venue, market type, period, line, side, player ID, and a stable leg ID.
2. **Point-in-time odds and lines:** single-leg price, direct same-game quote where licensed/available, bookmaker/provider, jurisdiction, quote timestamp, update timestamp, suspension/status, and rules for pushes/voids. Odds-API.io's verified SGP documentation exposes event legs, per-bookmaker eligibility, single prices, `updatedAt`, pre-match-only quote behavior, and direct quote endpoints; it also warns that regional prices can differ. [6]
3. **Historical outcomes:** final score, team/player box scores, play-by-play or event logs where available, market settlement outcomes, and exact historical line snapshots. Store only information known at each prediction timestamp.
4. **Availability and role:** injury/absence status, starters, expected minutes/snaps/usage/role, depth-chart changes, and status timestamps. Do not backfill a later official status into an earlier prediction.
5. **Context features:** rest, travel, venue, weather where material, pace/tempo, offensive/defensive ratings, opponent matchup, and sport-specific opportunity variables.
6. **Provider metadata and quality flags:** source, license/terms, revision/version, latency, missingness, settlement convention, and whether a value is provisional or final.
7. **User-safe audit fields:** model version, feature snapshot ID, prediction timestamp, data freshness age, and a reason code for abstention.

The NFL's official Next Gen Stats description shows the potential granularity of primary tracking data: player/ball tracking is captured at 10 times per second, with location, speed, distance and acceleration, and more than 200 new data points per play; those raw data are used to derive participation and advanced metrics. [4] A provider's NFL API documentation shows that endpoints have different call intervals (for example, five minutes for standings and fifteen minutes for player profiles) and include explicit season, player, team, market metadata, and other feed structure. [5] These are evidence for provenance/freshness design, not a claim that ChalkPicks has access to NFL tracking data.

## Implementation proposal for a read-only product

**Proposal:** Start with a two-stage service:

- Stage A estimates calibrated marginal distributions for every leg from point-in-time features.
- Stage B samples shared latent game factors or evaluates a fitted multivariate/coupled model to estimate the joint event.

Persist `parlay_model_run` records containing the leg IDs, feature snapshot, model version, marginal probabilities, joint probability, dependence multiplier, interval/quantiles, freshness age, and abstention flags. Recompute when a line, player availability, expected role, or major status input changes; retain prior snapshots for audit.

**Proposal:** Use a model ladder. Default to a conservative latent-factor Monte Carlo model for supported sport/market combinations. Use a copula or multivariate count model only after sufficient historical coverage and calibration evidence. Fall back to independence only as a clearly labelled baseline, never as the primary “correlation-aware” result.

**Proposal:** Include a hard abstain state when legs are not jointly supported, when eligibility/rules are unknown, when data are stale, or when the model is outside its trained sport/market domain. “No estimate” is preferable to a precise-looking unsupported number.

**Proposal:** Keep model-vs-provider comparison descriptive. Show `model_joint_probability`, `independence_baseline`, `provider_quote_implied_probability` (if legally/licensed and available), and `data_quality`; do not show a bet button, execution link, bankroll sizing, or automated action.

## Validation metrics and failure modes

**Metrics:**

- Marginal Brier score and log loss for each leg.
- Joint-event Brier score and log loss for the all-legs-win event.
- Reliability diagrams / calibration slope and intercept for marginal and joint probabilities.
- Expected calibration error (ECE), with sample-size warnings for rare parlays.
- Negative log likelihood or proper scoring rules for the full score/count distribution.
- Rank correlation and tail co-occurrence diagnostics for dependence structure.
- Coverage and sharpness of prediction intervals, if intervals are shown.
- Baseline deltas against independence, simple pairwise logistic models, and a sport-specific score model.
- Rolling, time-ordered out-of-sample performance by sport, league, market family, leg count, and dependence regime.

**Validation design:** Use point-in-time snapshots, chronological train/validation/test splits, and walk-forward re-fitting. The cited football study used rolling windows and next-week out-of-sample predictions, while the general backtesting guidance warns against look-ahead, survivorship, overfitting, selection, and unrealistic cost assumptions. [3] For this read-only product, transaction costs are not an execution input, but provider margin, quote latency, and market-rule differences remain necessary comparison caveats.

**Failure modes:**

- **Hidden leakage:** using closing lines, final injury reports, or revised player roles in an earlier snapshot.
- **Marginal calibration but bad dependence:** each leg looks accurate while the joint tail is wrong.
- **Sparse combinations:** a specific player/team/market pair has too few observations to estimate dependence.
- **Regime shift:** rule changes, coaching changes, pace changes, injuries, weather, or provider methodology invalidate historical relationships.
- **Selection bias:** only evaluating parlays that a sportsbook allowed or that a data vendor retained.
- **Line/settlement mismatch:** alternate lines, pushes, voids, overtime rules, player participation rules, and jurisdiction-specific settlement differ.
- **Provider quote staleness:** a direct quote is pre-match only or has moved since its leg snapshot; the verified SGP API documentation explicitly exposes eligibility, update times, status, and price-moved handling. [6]
- **Overconfident copula choice:** a single dependence family cannot capture every sport or tail behavior.
- **Multiple testing:** searching many combinations and highlighting only favourable historical results.
- **Correlation mistaken for causation or edge:** a relationship can be real but already reflected in the provider's combined price.
- **Responsible-use failure:** presenting a high-confidence parlay card can encourage risky behaviour even without execution.

## Freshness, privacy, and safety boundaries

**Freshness proposal:** Attach maximum ages by input class rather than one global TTL. As a starting policy: odds/lines and quote status should be near-real-time during active pre-match updates; availability and expected role should refresh whenever a status changes and be rechecked shortly before the event; static rosters/metadata can use provider-specific intervals; historical features can be versioned daily or per game. These are product proposals, not universal league rules. Display the timestamp and age on every estimate, and abstain if a critical input exceeds its TTL.

**Evidence:** Official/provider sources show that feed cadence is endpoint-specific, not uniform: SportsDataIO documents five-minute and fifteen-minute call intervals for different NFL feeds. [5] The SGP API documentation states that quotes are pre-match only, can be temporarily unavailable, and include `updatedAt` and status fields. [6]

**Privacy/safety boundary:** Use licensed, public, or contractually permitted sports and odds data. Do not ingest private user wagering history, financial data, location, identity, or health information unless separately authorized and necessary. Treat injury/health information as sensitive; use only public, licensed, role-relevant status fields and avoid exposing non-public medical detail. Encrypt secrets server-side, keep provider API keys out of clients, minimize retention, and log access.

**Product boundary:** ChalkPicks should be an informational analytics product. It may explain dependence, uncertainty, data quality, and model validation. It should not execute wagers, connect wallets, move funds, set stakes, recommend chasing losses, imply guaranteed profit, or disguise a model estimate as a bookmaker quote. Include responsible-gambling copy and an age/jurisdiction notice where required by the deployment context.

## Concrete candidate ChalkPicks modules

1. **Correlation Lens:** Select 2–8 supported legs and show marginal probabilities, independence baseline, joint probability, dependence multiplier, direction (positive/negative/uncertain), confidence band, and the exact feature/quote timestamps.
2. **Joint Outcome Explorer:** For supported games, visualize the simulated joint distribution: score cells, total × side outcomes, or player-opportunity × team-environment states. Include an “unsupported/abstain” state.
3. **Parlay Calibration Lab:** Read-only dashboard of Brier/log loss, reliability plots, ECE, sample counts, and rolling walk-forward results by sport, market, leg count, and model version.
4. **Market-Quote Audit:** Where contractually permitted, compare the model joint probability with a provider's direct SGP quote-implied probability and show quote age, jurisdiction, eligibility, and price-moved flags. No execution CTA.
5. **Data Freshness Monitor:** Show stale odds, availability changes, missing role inputs, suspended markets, and provider outages; automatically downgrade or suppress affected estimates.
6. **Scenario and Sensitivity Panel:** Let users change a non-executing assumption such as player participation or total-environment factor and observe how the joint estimate changes, clearly marked as hypothetical.
7. **Research Export:** Export model version, leg IDs, point-in-time feature snapshot IDs, timestamps, estimates, intervals, and validation metadata for audit—not a bet slip or action payload.
8. **Responsible-Use Guardrail:** Persistent disclosure that estimates are uncertain, historical validation is not a guarantee, and the tool does not place wagers or provide financial advice.

## References

[1]: https://www.ubplj.org/index.php/jpm/article/view/1562 "Correlated Parlay Betting: An Analysis of Betting Market Profitability Scenarios in College Football"
[2]: https://www.caesars.com/sportsbook-and-casino/betting-guide/same-game-parlay "Same Game Parlay Guide: How SGPs Work, Odds, and Strategy"
[3]: https://www.sciencedirect.com/science/article/pii/S0169207017300018 "A bivariate Weibull count model for forecasting association football scores"
[4]: https://operations.nfl.com/game-operations-logistics/technology/performance-tracking-data-next-gen-stats "NFL Next Gen Stats performance tracking data"
[5]: https://sportsdata.io/developers/api-documentation/nfl "SportsDataIO NFL API Documentation"
[6]: https://docs.odds-api.io/guides/sgp "Same Game Parlay API: Quote Parlay Prices Per Bookmaker"
