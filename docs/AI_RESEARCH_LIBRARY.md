# ChalkPicks Pro AI Research Library

**Purpose.** This document consolidates the ten successful research notes into one implementation-oriented library for ChalkPicks Pro. It distinguishes **research-backed findings** from **proposed ChalkPicks implementation**. It is an analytics and architecture document, not a claim of profitable betting, trading, or execution capability.

## Executive synthesis

The research converges on a verifiable, timestamped, read-only analytics platform. ChalkPicks should own canonical identity, provenance, deterministic odds/math, model evaluation, authorization, and user-facing safety language. AI may summarize, classify, retrieve, explain, or assist an analyst, but it must not become authoritative for odds, picks, model probabilities, permissions, billing, credentials, wallets, or external actions. Research repeatedly recommends calibrated probabilities, uncertainty intervals, walk-forward validation, immutable point-in-time snapshots, explicit freshness, and abstention when data are stale, contradictory, unsupported, or outside the trained domain [1][2][3].

The practical order is: first harden identity/provenance and read-only provider adapters; then build deterministic probability, freshness, calibration, and audit contracts; then add domain models one at a time; then add an isolated AI boundary for grounded summaries and research assistance; and only after measured internal validation consider a tightly scoped, time-limited review mode. Nothing in this library authorizes sportsbook login, bet placement, exchange order routing, wallet connection, custody, payment changes, or prediction-market trading.

## Research-backed versus proposed implementation

### Research-backed

The notes support the following conclusions:

- Statistical arbitrage, line movement, CLV, prediction-market discrepancies, and liquidity signals are diagnostics whose validity depends on timestamp alignment, market-rule matching, freshness, calibration, sample size, and friction/settlement caveats [4][5][6][7].
- Bayesian and Monte Carlo methods are useful for distributions, scenarios, and uncertainty propagation; simulation does not create predictive power when the underlying model or inputs are biased [1][2].
- Player projection benefits from opportunity/rate separation, partial pooling, component models, calibrated intervals, and time-ordered validation [8].
- Correlated parlays require a joint probability or dependence model; multiplying marginal probabilities is valid only under defensible independence [9].
- Injury intelligence should prioritize official, timestamped availability states and uncertainty, not diagnosis or medical authority [10].
- Prediction-market prices can be interpreted as market-assigned probabilities, but bid/ask, depth, fees, time-to-expiry, contract rules, and settlement sources matter [7].
- AI infrastructure and agent workspaces should be optional, isolated, auditable, least-privilege, and outside the critical path; provider/model licenses and deployment security require separate review [11][12].

### Proposed ChalkPicks implementation

The following are designs inferred from the research and current repository reality, not facts established by the cited sources:

- A single provider-neutral contract and append-only snapshot ledger for events, markets, players, quotes, availability, model runs, and explanations.
- A deterministic analytics core that exposes typed read procedures and never delegates authorization or arithmetic to an LLM.
- A model ladder with explicit baseline, calibrated model, joint/dependence model, and abstain states.
- An isolated Express-facing AI gateway with schema validation, timeouts, quotas, redaction, audit logs, feature flags, deterministic fallback, and no mutation tools.
- A time-limited, auditable 24-hour AI review entitlement/feature flag backed by synthetic or sanitized data and automatic expiry/revocation.
- A complex mixed-American/decimal multi-way arbitrage calculator presented as a read-only mathematical diagnostic, never as an execution payload.

## The ten research domains

### 1. Statistical arbitrage and cross-provider discrepancy

**Research-backed finding.** Statistical arbitrage is broader than a two-book comparison: the literature includes relative-value spreads, cointegration, stationary residuals, mean reversion, and portfolio-weighting frameworks, with performance assessed after frictions [4]. Sports inefficiencies can be season- or league-specific and may not persist; small samples can create apparently significant effects under full efficiency [4].

**Useful quantities.** Convert odds to decimal and raw implied probability, then normalize across complete mutually exclusive outcomes: `q_i = 1 / d_i`, `p_no_vig,i = q_i / Σq`. A model-market residual is `p_model - p_market`; an EV-style diagnostic is `p_model*d - 1`. For comparable time series, fit the spread only on a training window, test stationarity, estimate half-life, and show the current z-score as a diagnostic rather than an action signal [4].

**Proposed module.** `StatArb Monitor` should show aligned event/market/side/point, model and consensus probabilities, provider count, price age, vig estimate, confidence/coverage, and an abstain/data-quality state. A separate `Mean-Reversion Diagnostics` view can show spread, z-score, stationarity, half-life, regime breaks, and out-of-sample history. Use neutral labels such as “model-market discrepancy” and “historical signal.”

### 2. Bayesian probability and hierarchical modeling

**Research-backed finding.** Bayesian models combine priors and observed data to produce posterior and posterior-predictive distributions; hierarchical models partially pool information across teams, players, seasons, or leagues and can stabilize sparse samples, though overshrinkage is a real risk [1]. Posterior predictive checks compare replicated and observed means, variance, quantiles, extremes, and domain-specific statistics [1].

**Useful quantities.** For a binary outcome, `y ~ Bernoulli(p)` with a logit linked to home advantage and pre-cutoff covariates. Sport-specific score models may use Poisson or negative-binomial rates; priors must be checked with prior-predictive simulation. Display posterior means, credible intervals, scenario probabilities, model version, and data cutoff. Market-implied probabilities are a reference layer and can contain bookmaker margin [1].

**Proposed module.** `Bayesian Game Probability` should return versioned win/cover/total distributions, intervals, scenario deltas, posterior-predictive checks, calibration, and a provenance ledger. No probability should appear without `generated_at`, `data_as_of`, sample/support metadata, and a model version.

### 3. Monte Carlo simulation and scenario analysis

**Research-backed finding.** Monte Carlo propagates uncertainty through a specified model; it does not repair biased inputs or misspecification [2]. A simple event estimate is `P(event) ≈ (1/N) Σ I(event_i)`, and Bernoulli sampling error is approximately `sqrt(p(1-p)/N)`. Posterior/predictive simulation can include both aleatoric outcome randomness and epistemic parameter uncertainty [1][2].

**Useful quantities.** Use calibrated binary/multiclass outcomes, sport-specific score/state-transition models, hierarchical parameter draws, and explicit labeled scenarios. Validate with Brier/log loss, reliability, distributional checks, interval coverage, Monte Carlo standard error, and chronological splits [2].

**Proposed module.** `Game Simulation Card`, `Scenario Lab`, `Player Distribution Explorer`, and `Season/Playoff Simulator` should show draws, quantiles, assumptions, timestamps, model/data hashes, and a visible “estimate, not certainty” notice. Recompute after material lineup, injury, weather, schedule, or data-correction changes; show stale/unavailable rather than silently serving an old run.

### 4. Machine-learning player projections

**Research-backed finding.** Player projections should forecast opportunity-adjusted production, not equate one box-score result with ability. Evidence supports hierarchical Bayes, age/position/team/park effects, time evolution, component models, partial pooling, and predictive intervals [8]. Opportunity and efficiency should be modeled separately because minutes, plate appearances, routes, carries, and possessions can dominate production [8].

**Useful quantities.** A two-stage design estimates expected opportunity and expected rate conditional on opportunity, with `E[production] = E[opportunity] * E[rate]`; full distributions should model residual dependence. Use negative binomial for overdispersed counts, binomial/beta-binomial for bounded rates, and calibration on an untouched period [8].

**Proposed module.** `Player Projection API` should return target, horizon, mean/median, p10/p25/p75/p90, sample size, freshness, data cutoff, model version, and calibration status. `Role and Availability Monitor` should widen or suppress forecasts when role certainty is low. Features must retain observed/received times and schema/version lineage; do not expose protected health information, biometrics, or private data.

### 5. Market-making and liquidity diagnostics

**Research-backed finding.** Sportsbook quotes generally do not expose a transparent central limit order book. Displayed depth alone is not liquidity; CME emphasizes fill quality and price impact, while order-book research relates spread, order arrival, resiliency, and impact to market structure [13][14]. Therefore sportsbook analytics should use proxies and must not claim hidden depth or guaranteed fill.

**Useful quantities.** In probability space, track cross-book dispersion, quote age, update intensity, persistence, consensus movement, suspension state, and recovery time. Use true bid/ask, depth, VWAP impact, and order-flow imbalance only where a licensed exchange feed supplies the required event-level fields. The Odds API documents event/bookmaker/market/outcome/price/point/last-update fields and suspension semantics [15].

**Proposed module.** `Liquidity Lens` should label fields `observed`, `estimated`, or `unavailable`, and distinguish sportsbook cross-book dispersion from an exchange bid-ask spread. A later `CLOB Microstructure Lab` must remain a separate adapter and metric type. Never show “guaranteed liquidity,” “execution probability,” or a bet/order CTA.

### 6. Closing Line Value (CLV)

**Research-backed finding.** CLV is a retrospective comparison between a recorded entry and a defined closing reference; it is a decision-quality and market-quality diagnostic, not a result forecast or profit guarantee [5]. Academic evidence finds non-monotonic late movement and possible overreaction, so a close must be defined per sport, market, source, and timestamp [5]. Historical feeds may be interval snapshots rather than tick-level truth [15].

**Useful quantities.** Convert American to decimal, normalize fair probabilities within a complete market, and report `CLV_prob = p_close^fair - p_entry^fair`. A log-price convention can be `CLV_log = log(d_entry) - log(d_close)` for the same outcome. For spreads/totals store both point and price CLV; never compare different rules, periods, lines, or settlement conventions [5].

**Proposed module.** `CLV Monitor` and `Pick Quality Dashboard` should retain entry source/time, selected close, requested/returned snapshot times, gap, price CLV, line CLV, source dispersion, and unavailable/invalid-close states. Keep hypothetical user-entered positions separate from execution or transaction records.

### 7. Correlated parlays and joint outcomes

**Research-backed finding.** A parlay requires the joint event. The independence shortcut `ΠP(X_i=1)` is valid only when the legs are independent; same-game legs commonly share pace, game environment, team success, player opportunity, and availability drivers [9]. Peer-reviewed work supports dependent marginals and copulas for joint score/event distributions [9].

**Useful quantities.** Show marginal probabilities, a joint probability, and a descriptive dependence multiplier `D = P(all)/ΠP(leg_i)`. A conditional latent-factor model can estimate `E_Z[Π p_i(Z)]`; copula or multivariate count models are later options after enough coverage and calibration. Hard-abstain when rules, joint support, freshness, or domain coverage are inadequate [9].

**Proposed module.** `Correlation Lens` should support 2–8 supported legs and show marginal probabilities, independence baseline, joint probability, dependence direction, intervals, exact feature/quote timestamps, and an unsupported state. Never render a bet slip, stake, bankroll sizing, or execution link.

### 8. Injury intelligence and availability

**Research-backed finding.** Injury intelligence should be an availability and uncertainty layer, not diagnosis. Official reports provide time-varying states such as Available, Questionable, and Out; the NBA describes reporting deadlines and continual updates [10]. Research reviews warn that published injury studies are heterogeneous and often limited in sample, interpretability, and generalizability [10].

**Useful quantities.** Preserve raw official status/reason text, source and effective timestamps, status transitions, time-to-first/last report, and separate targets for inactive/not playing, active-but-restricted uncertainty, and return/recurrence. A calibrated logistic baseline is safer than an opaque model initially; a time-to-event model is a later proposal [10].

**Proposed module.** `Injury Intelligence Feed`, `Availability Timeline`, and `Rotation Impact Sandbox` should display official status first and model output second. Use a 15-minute active-window stale badge as an initial product proposal, subject to league/provider terms. Never infer or expose diagnosis, treatment, protected health information, or private medical data.

### 9. Real-time line movement

**Research-backed finding.** A line movement is an observed change, not proof of predictive value. Provider documentation distinguishes changed odds, point/price/status, timestamps, suspensions, replacements, and feed cadence; Betfair stream data additionally require publication time and sequence/clock handling [6]. Research finds movement can be non-monotonic and autocorrelated, so “steam move equals pick” is unsupported [6].

**Useful quantities.** Decompose movement into price delta, point delta, breadth, velocity, persistence/reversal, dispersion, status, and data age. Use canonical decimal and implied-probability transformations, log changes, side-aware point changes, robust median/MAD outlier detection, and no-lookahead time splits [6]. A heartbeat is liveness, not a new quote.

**Proposed module.** `Line Movement Monitor`, `Movement Timeline`, `Consensus vs Outlier Panel`, `Change Log Ingestion Service`, and `Feed Health Dashboard` should be append-only and idempotent. Show provider and receipt timestamps, sequence gaps, mapping/replacement events, suspension markers, and stale suppression. Labels should say “observed movement” and “historical association,” never “inside information,” “guaranteed edge,” or “bet now.”

### 10. Prediction-market inefficiencies

**Research-backed finding.** Kalshi describes a 70-cent Yes contract as a 70% market-assigned probability; Polymarket describes share prices between $0 and $1 that represent market belief, while noting that buyers pay the ask and sellers receive the bid [7]. Calibration may depend on time-to-expiry, and contract rules/verification sources determine settlement [7]. REST data can lag; WebSockets are preferred for current state where permitted [7].

**Useful quantities.** Track bid, ask, midpoint, last trade, depth, spread, quote age, volume, time-to-expiry, rules, resolution source, and void/postponement state. Compare a calibrated model probability with market probability as a diagnostic gap, with conservative bid/ask-aware intervals. Use Brier, log loss, ECE, reliability curves, sample counts, and walk-forward evaluation [7].

**Proposed module.** `Prediction Market Monitor`, `Market-vs-Model Diagnostic`, `Cross-Market Consistency Dashboard`, `Calibration Lab`, `Order-Book Health Panel`, and `Contract Rules and Settlement Card` must be read-only. A discrepancy is not a buy/sell instruction, and market data must never be converted into wallet, order, or trading functionality.

## Shared architecture and data contracts

### Canonical layers

**1. Provider adapters.** Each adapter handles one licensed/public source, its schema, cadence, quota, rights, and failure behavior. Current repository reality is MySQL + Drizzle with existing ESPN, API-Sports, The Odds API, odds-api.io, and SharpAPI integrations; do not add a second database or duplicate provider without an explicit decision.

**2. Identity and reconciliation.** Maintain internal IDs plus provider IDs for events, participants, players, markets, contracts, and outcomes. Reject unknown identities, impossible timestamps, duplicate provider IDs, mismatched periods/points, and unresolved replacements. Compare sources only after reconciliation.

**3. Immutable observation ledger.** Every observation should carry a stable domain key, `provider`, `providerRecordId`, `sport`, `league`, `season`, `eventId`, participant/player/market identity, original representation, normalized value, `sourceUpdatedAt`, `fetchedAt`, `validFrom`, `validTo`, `verificationStatus`, `provisional/final` state, source URL where allowed, raw-payload reference/hash subject to provider terms, and a conflict/missingness reason. Never overwrite a point-in-time odds, injury, market, or model snapshot.

**4. Deterministic analytics core.** Own odds conversion, no-vig normalization, CLV, movement, stake arithmetic, simulation orchestration, calibration, eligibility, freshness, and abstention in tested TypeScript/Python services. The LLM may explain a result produced by these services; it may not calculate authoritative values or decide whether a request is authorized.

**5. Model registry and evaluation ledger.** Store model/version hash, feature schema, training window, cutoff policy, random-seed policy, input snapshot IDs, output distribution, calibration snapshot, evaluation metrics, subgroup slices, approval state, and rollback path. Preserve an immutable evaluation table so later provider corrections do not rewrite the original information set [4].

**6. Read-only API surface.** Expose typed query procedures for observations, timelines, model runs, diagnostics, calibration, provenance, feed health, and exports. Mutation endpoints should be limited to internal ingestion, model governance, audit, and entitlement operations; there must be no external order, wager, wallet, credential, or payment action in this research surface.

### Shared contract fields

At minimum, analytics responses should include:

```ts
interface AnalyticsEnvelope {
  domain: string;
  entityKey: string;
  generatedAt: string;
  dataAsOf: string;
  sourceAgeSeconds?: number;
  source: { provider: string; recordId?: string; url?: string };
  modelVersion?: string;
  featureSnapshotId?: string;
  verificationStatus:
    | "verified"
    | "provisional"
    | "conflicted"
    | "stale"
    | "unavailable";
  estimateStatus: "available" | "abstain" | "insufficient_data";
  assumptions: string[];
  values: Record<string, unknown>;
  auditId: string;
}
```

This is a proposed contract. Field names may be adapted to the existing tRPC/Drizzle codebase, but the semantics should remain explicit.

### Freshness and abstention

Freshness is part of every signal. Use category-specific TTLs rather than a single global value: live quotes/order books and status can require seconds or sub-minute checks; injury/lineup inputs refresh on source change and near start; historical features are versioned; model retraining follows a declared cadence. If a critical input is stale, missing, suspended, contradictory, unlicensed, or outside model scope, return `stale`, `conflicted`, `unavailable`, or `abstain` rather than a fabricated or silently cached value [1][4][6][10].

## Complex mixed-American/decimal multi-way arbitrage diagnostic

### Scope and terminology

This is a **proposed read-only calculator** for complete mutually exclusive markets with outcomes priced in mixed American and decimal formats. It should be called a “multi-way price-consistency/arbitrage diagnostic,” not a guaranteed-profit feature. The source notes support odds conversion and multi-outcome no-vig normalization; the following stake allocation is implementation math derived from those conventions [4][6].

### Canonical conversion

For decimal odds `d > 1`, raw implied probability is `q = 1/d`.

For American odds `a`:

- If `a > 0`, `d = 1 + a/100` and `q = 100/(a+100)`.
- If `a < 0`, `d = 1 + 100/|a|` and `q = |a|/(|a|+100)`.

For every outcome, preserve original format/value, normalized decimal value, provider, timestamp, market key, point/period, rules, and status. Reject a calculation when outcomes are not mutually exclusive and exhaustive, when rules/settlement differ, when a side is stale/suspended, or when event/market identity is unresolved.

### Multi-way test and equal-payout allocation

Given `K` outcomes with decimal prices `d_i` and `q_i = 1/d_i`, compute:

- `S = Σ_i q_i` (the combined implied probability before normalization).
- `arbMargin = 1 - S`.
- `grossReturnFactor = 1/S` when `S > 0`.
- For a total diagnostic stake `T`, allocate `stake_i = T * q_i / S`.
- The gross payout if any one outcome wins is `stake_i*d_i = T/S`.
- The equalized gross profit is `T*(1/S - 1)` before fees, limits, void rules, tax, slippage, or execution effects.

A result is mathematically “underround” only when `S < 1` under the stated, matched market assumptions. `S >= 1` is not an arbitrage result. Rounding to currency units can destroy the theoretical margin, so the UI must show pre-rounding and rounded stakes, residual payout differences, and a `roundingRisk` flag. This is a diagnostic, not an instruction to place bets.

### Cross-provider and mixed-market safeguards

The service must not combine a home-moneyline quote with an alternate-period away quote, a three-way regulation market with a two-way including overtime, different player-prop settlement rules, different regional books, or a prediction-market contract with a sportsbook outcome merely because labels look similar. Each leg requires the same canonical event, market family, period, point, side/outcome, participant, and settlement policy. Display provider quote age and source status per leg. A “missing outcome,” “void uncertainty,” “limit uncertainty,” “regional mismatch,” or “rules mismatch” state must suppress the underround label.

The UI should show a transparent table: outcome, source, original odds, decimal odds, raw implied probability, quote age, status, proposed diagnostic stake, gross payout, and assumptions. It must not collect sportsbook credentials, generate betslips, open execution links, connect wallets, set bankroll/stakes as advice, or call an external betting/trading API.

## 24-hour AI-agent review mode

### Recommended control

**Proposal:** implement review mode as an auditable, time-limited read-only entitlement or feature flag—not as a new subscription bypass and not as an agent with production authority. A review grant should contain `grantId`, user/admin subject, reason, scope, allowed domains, data class (`synthetic` or `sanitized`), created time, absolute `expiresAt` no later than 24 hours, revocation state, issuer, and an append-only audit trail.

### Allowed behavior

During the grant, the agent may:

- Read synthetic or sanitized fixtures and approved read-only analytics envelopes.
- Summarize model runs, explain provenance, compare validation metrics, draft QA findings, and identify missing/stale/conflicted inputs.
- Produce structured JSON conforming to a schema, with source/observation IDs and uncertainty labels.
- Call only allowlisted read procedures through a server-side adapter with tenant scoping, rate limits, prompt/data grounding, redaction, and request timeouts.
- Be automatically disabled at expiry, on explicit revocation, on credential/session invalidation, or when the feature flag is turned off.

### Explicitly forbidden behavior

Review mode must not bypass or modify:

- Stripe checkout, subscription state, entitlement checks, promo rules, or billing webhooks.
- Admin roles, authorization, tenant boundaries, server secrets, provider credentials, or environment variables.
- Sportsbook accounts, sportsbook login, bet execution, exchange orders, prediction-market trading, wallets, signing, custody, deposits, withdrawals, or payment methods.
- Production writes to odds, picks, ledgers, user balances, model approvals, or provider configuration.
- Data licensing, retention, deletion, age/jurisdiction, responsible-use, or audit requirements.

The server must enforce these boundaries; prompt instructions or UI hiding are not security controls. The agent should receive only the minimum sanitized fields needed for the review. Synthetic fixtures should be clearly labeled so the agent cannot present test values as live odds or real opportunities.

### Review-mode audit and expiry design

Every request should log the grant ID, actor, feature flag state, data class, tool/procedure name, input/output schema versions, source IDs, timestamps, latency, refusal/abstention reason, and redaction result. Use a hard server-side expiry check on every request and on streaming/session continuation. Revoke immediately on admin action, abuse signal, policy change, or source/credential incident. Do not rely on a client timer. At expiry, terminate sessions and reject tokens; retain only the minimum audit record required by policy.

The recommended initial mode is a one-user internal review with synthetic/sanitized data, no external network tools, no shell/file tools, no code execution, no autonomous loops, and no production mutation procedures. A later pilot can evaluate factuality, schema validity, latency, cost, data egress, refusal behavior, and deterministic fallback against a fixed replayable dataset [11][12]. If the measured benefit does not justify operational risk or cost, remove the flag without changing the core analytics system.

## AI architecture and provider boundaries

Research on candidate AI tools supports a narrow boundary: Hugging Face Transformers can serve a validated NLP/multimodal task behind a separate service; LibreChat or Open WebUI can be isolated analyst consoles; Jan is a later local PoC; Cline, Aider, OpenHands, and LobeHub are internal developer/operator tools, not runtime dependencies; Continue and Roo Code should not be selected for new investment under the supplied evidence [11].

A private OpenAI-compatible gateway such as LiteLLM is a proposed control plane for provider routing, fallbacks, virtual keys, budgets, rate limits, guardrails, and metrics, subject to license review [12]. Ollama is optional private inference and must remain behind the ChalkPicks backend/private network because its local API has no authentication by default; vLLM is a GPU-oriented option with trusted-network security requirements [12]. No model provider should receive secrets, private health information, user financial data, wallet keys, or unrestricted raw provider feeds.

## Implementation sequencing

### Phase 0 — contracts and guardrails

1. Confirm the existing MySQL + Drizzle decision and inventory current provider adapters.
2. Define canonical event/player/market/contract identity, timestamps, validity windows, source/license metadata, conflict states, and raw-payload retention rules.
3. Add shared `AnalyticsEnvelope`, freshness, abstention, audit, and model-run schemas.
4. Test server-only secrets, production boot guards, rate limits, tenant checks, redaction, and no external-action routes.

**Exit criteria:** malformed/mismatched/stale inputs fail closed; no client receives provider credentials; every displayed estimate has provenance and age.

### Phase 1 — deterministic read-only foundation

1. Implement odds normalization across American, decimal, and multi-outcome markets.
2. Persist append-only odds, status, injury, market-contract, and model snapshots.
3. Build feed health, mapping conflicts, correction history, and replay tooling.
4. Add CLV, line movement, data-quality, and no-vig unit/integration tests.
5. Implement the mixed-format multi-way diagnostic with rounding/rules safeguards.

**Exit criteria:** calculations are reproducible from stored snapshots; no execution or wallet semantics exist.

### Phase 2 — calibrated domain models

1. Start with Bayesian/Monte Carlo game probabilities and player projections for a bounded sport/market scope.
2. Add official availability normalization and a transparent baseline before any complex injury model.
3. Add CLV and movement evaluation with chronological/walk-forward splits.
4. Add correlated-parlay joint modeling only where historical coverage and calibration support it.
5. Add prediction-market diagnostics only after contract rules, settlement source, bid/ask, and provider terms are modeled.

**Exit criteria:** every model has a model card, baseline comparison, leakage checks, calibration/coverage metrics, subgroup slices, abstention logic, and rollback.

### Phase 3 — isolated AI research boundary

1. Choose one measurable use case: grounded sports-news classification, research summarization, or analyst Q&A over read-only data.
2. Add schema validation, timeout/rate limits, redaction, prompt/data grounding, deterministic fallback, and feature flags.
3. Evaluate one separate inference endpoint or internal analyst console on a fixed replayable dataset.
4. Threat-model prompt injection, malicious files, tool abuse, cross-tenant access, secret exposure, egress, retention, and outage behavior.
5. Keep AI off by default for customer traffic until internal metrics and legal/license review pass.

**Exit criteria:** AI cannot authoritatively change picks, probabilities, entitlements, credentials, billing, or external actions; its output is traceable to approved source IDs.

### Phase 4 — 24-hour review pilot

1. Create the time-limited entitlement/flag and server-side expiry/revocation checks.
2. Restrict the tool registry to read-only procedures and synthetic/sanitized fixtures.
3. Log every invocation, schema, source ID, refusal, redaction, and expiry event.
4. Run a small internal pilot and compare against deterministic reports.
5. Remove or expand only after explicit security, legal, responsible-use, and product review.

## Read-only and security boundary checklist

- No sportsbook, exchange, prediction-market, wallet, custody, bank, payment, or credential integration in these analytics modules.
- No client-side provider secrets; keep credentials in server-only environment configuration.
- No fabricated odds, injuries, movement, historical snapshots, or “fallback” records when a provider fails.
- No unsupported claims of guaranteed profit, risk-free execution, sharp money, inside information, win rate, ROI, or product-market fit.
- No private medical records, protected health information, precise location, user financial data, bettor profiling, or inferred vulnerable behavior.
- No silent averaging of incompatible injury statuses, markets, periods, rules, or settlement sources.
- No random train/test splits where time, player, team, event, or report history can leak; use chronological, rolling-origin, embargoed, or forward holdouts [1][2][8][9].
- No LLM authority over arithmetic, model approval, access control, billing, or action permissions.
- Use visible source, `as_of`, age, model version, assumptions, sample size, uncertainty, and abstention states.
- Apply provider licensing, redistribution, caching, retention, attribution, jurisdiction, deletion, and rate-limit requirements before production display.

## Supporting topic notes

The ten source notes remain the supporting material behind this report: `docs/research/01-statistical-arbitrage.md` through `docs/research/10-prediction-market-inefficiencies.md`. They provide the domain-specific formulas, evidence summaries, proposed modules, failure modes, freshness guidance, and reference URLs consolidated above. The AI-agent and provider reviews in `docs/AI_AGENT_ALTERNATIVES_RESEARCH.md` and `docs/AI_PROVIDER_EVALUATION.md` support the isolated AI boundary. `docs/SPORTS_DATA_PIPELINE.md` and `docs/OPS_SECURITY_APPLIED.md` support the current repository and operational constraints.

## References

[1]: https://mc-stan.org/docs/stan-users-guide/posterior-predictive-checks.html "Stan User’s Guide: Posterior and Prior Predictive Checks"
[2]: https://pmc.ncbi.nlm.nih.gov/articles/PMC9199346/ "Artificial data in sports forecasting: a simulation framework for analysing predictive models in sports"
[3]: https://scikit-learn.org/stable/modules/calibration.html "Probability calibration — scikit-learn"
[4]: https://onlinelibrary.wiley.com/doi/abs/10.1111/joes.12153 "Statistical Arbitrage Pairs Trading Strategies: Review and Outlook"
[5]: https://pubsonline.informs.org/doi/abs/10.1287/mnsc.2022.00456 "Inefficient Forecasts at the Sportsbook: An Analysis of Real-Time Betting Line Movement"
[6]: https://the-odds-api.com/liveapi/guides/v4/ "The Odds API V4 Documentation"
[7]: https://docs.kalshi.com/getting_started/quick_start_market_data "Kalshi API Documentation: Quick Start Market Data"
[8]: https://faculty.wharton.upenn.edu/wp-content/uploads/2009/11/Shanejensen.traj09.pdf "Hierarchical Bayesian Modeling of Hitting Performance in Baseball"
[9]: https://www.sciencedirect.com/science/article/pii/S0169207017300018 "A bivariate Weibull count model for forecasting association football scores"
[10]: https://pmc.ncbi.nlm.nih.gov/articles/PMC12575970/ "Machine learning applications in sports injury prediction: A Narrative Review"
[11]: https://github.com/huggingface/transformers "Hugging Face Transformers repository"
[12]: https://github.com/BerriAI/litellm "LiteLLM repository"
[13]: https://www.cmegroup.com/education/articles-and-reports/assessing-liquidity "CME Group, Assessing liquidity – Revisiting whether book depth is a sufficiently representative measure of market liquidity"
[14]: https://academic.oup.com/rfs/article-abstract/18/4/1171/1595760 "Foucault, Kadan, and Kandel, Limit Order Book as a Market for Liquidity"
[15]: https://the-odds-api.com/historical-odds-data/ "The Odds API Historical Odds Data"

: https://github.com/chalkpicks/chalkpicks-pro "ChalkPicks Pro repository"
