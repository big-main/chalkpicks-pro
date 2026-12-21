# Player Props Engine 2.0 — Independent Agent Comparison

## Purpose

Add an evidence-first comparison layer to Player Props Engine 2.0. The system must compare independent evidence streams, not count repeated opinions as proof. This document extends the existing implementation plan; it does not claim that agents, models, data feeds, or live comparisons are already implemented.

## Core rule: independence before consensus

Each analyst must receive the same versioned, timestamped evidence packet and produce its own structured result before seeing another analyst's output. The consensus service may combine completed results only after independence checks pass.

Multiple agents using the same source, model family, prompt, or cached projection are correlated opinions. They must not be counted as independent confirmations. Store source lineage and model lineage for every result.

## Agent roles

| Agent                      | Input focus                                                                          | Required output                                                               |
| -------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Statistical model          | Verified player game logs, role, minutes/usage, opponent context                     | Projection, probability distribution, sample size, model version, uncertainty |
| Matchup analyst            | Opponent tendencies, pace/volume, role-specific matchup                              | Directional adjustment with cited feature inputs; no unsupported narrative    |
| Availability analyst       | Official injury reports, roster status, confirmed starters/lineups, expected minutes | Status, source, timestamp, confidence, unresolved conflicts                   |
| Market analyst             | Actual sportsbook player-prop quotes                                                 | Exact event/player/market/line/side/book/price and quote timestamp            |
| Market movement analyst    | Time series of comparable quotes                                                     | Opening/current line and price, movement, timestamps, book coverage           |
| Independent challenger     | Same evidence packet, hidden candidate recommendation                                | Independent probability and rationale; must not see other agent outputs       |
| Contrarian reviewer        | Candidate plus source packet                                                         | Strongest reasons against, failure modes, missing evidence                    |
| Risk and data-quality gate | All completed outputs and provenance                                                 | Eligibility, flags, correlation warnings, missing-data reasons                |
| Consensus service          | Validated independent outputs                                                        | Transparent weighted synthesis, disagreement, confidence and audit trail      |

These are logical responsibilities. They do not require one separately hosted LLM per role. Deterministic code should perform calculations, validation, de-vigging, freshness checks, and risk gates. LLMs should summarize or investigate evidence, not invent probabilities or prices.

## Required canonical comparison record

Every analyst result should be stored in a versioned record containing:

- prediction ID, event ID, sport, league, event start time
- player identity and team identity resolved against a canonical roster
- market key, market definition/settlement rules, line, side
- model/agent ID, model version, prompt or ruleset version
- probability or projection, uncertainty interval, sample size
- evidence source IDs, source timestamps, retrieval timestamps, and lineage
- injury/availability assumptions
- created-at timestamp and expiration/freshness status
- explanation and explicit counter-evidence
- validation status and rejection reason, if any

Do not merge records with different event IDs, players, market definitions, lines, settlement rules, or quote timestamps into a single comparison.

## Consensus and pricing rules

1. Validate event, player, market, line, settlement rules, and source freshness before comparing results.
2. Require genuinely distinct model/data lineages before reporting model agreement.
3. Keep statistical probability separate from market-implied probability.
4. Convert American odds to implied probability; remove vig only from a valid matched outcome set for the same book, market, and line.
5. Compare a model probability with the price available at the same timestamp or explicitly disclose timestamp mismatch.
6. Calculate expected value only when the model is calibrated on relevant chronological holdout data and the quote is real, current, and settlement-compatible.
7. Never infer sharp money from ordinary line movement alone. Label observed movement and source coverage; reserve “sharp” for independently supported evidence.
8. Show disagreement and missing evidence. Do not average incompatible markets or conceal an outlier.
9. No fabricated lines, odds, injury status, projections, source citations, or performance claims.
10. Never display 100% confidence. Low confidence and speculative leans may be shown with explicit labels, but must not be promoted as verified +EV.

## Suggested scorecard

The previously proposed 100-point scorecard is a display rubric, not a probability model. Keep its dimensions separate and expose each component:

- statistical model quality: 25
- independent model agreement: 15
- sportsbook price comparison: 15
- matchup evidence: 10
- injury and lineup verification: 10
- recent performance: 10
- line movement: 10
- data quality: 5

Do not calculate a score when required dimensions are missing and then silently normalize the remaining weights. Either show “incomplete score” with missing dimensions or explicitly version a documented reweighting policy. This score must never be presented as the probability of winning.

## User interface

Add an Independent Comparison panel to the Player Props Engine 2.0 experience with:

- candidate prop and exact book/line/price
- separate model probability and market/no-vig probability
- one row per analyst, with model version and independent/dependent lineage badge
- agreement and disagreement visualization
- evidence/source timestamps and freshness indicators
- injury/lineup status and unresolved conflicts
- strongest reasons for and against
- EV status: verified, unavailable, or not eligible (with reason)
- audit trail showing when each agent completed before consensus

An empty or unverified state must be explicit. Do not render sample/demo agents as real analysis.

## CS2 / esports extension

CS2 must use its own sport-specific statistical and settlement model. Candidate markets include kills, headshots, map-specific kills, and series/map totals, but a market remains disabled until an authorized provider supplies actual quotes and verifiable player/map statistics with documented settlement rules. Track map count, opponent, role, roster changes, map pool, format, overtime/void rules, and player participation. Do not extrapolate NBA/NHL features into esports.

## Implementation sequence

### A. Foundation

- Remove synthetic player-prop fallback from the existing request path (per the main Engine 2.0 plan).
- Normalize actual odds-provider player-prop outcomes and preserve quote provenance.
- Establish canonical sport, event, player, and market registries.
- Add typed schemas for agent results, source lineage, comparison status, and audit records.

### B. Deterministic analytics

- Implement odds conversion, matched-market no-vig calculation, quote freshness, line matching, and EV eligibility as tested pure functions.
- Keep model probabilities unavailable until a validated model exists; never fill gaps with an LLM guess.
- Add chronological backtesting and probability calibration.

### C. Independent analysis

- Add statistical model and independent challenger behind feature flags.
- Enforce blind execution: each result is persisted before the comparison service can read peer outputs.
- Add matchup, availability, and contrarian analysis only when verified evidence adapters are available.
- Record source/model lineage to prevent duplicate evidence from inflating agreement.

### D. Comparison UI

- Render real persisted comparisons only.
- Display partial coverage and disagreement clearly.
- Preserve existing authentication, feature gates, credits, subscriptions, and billing behavior.

### E. Expansion

- Enable additional sports one at a time after data coverage, model validation, and settlement tests pass.
- Treat CS2 as a separate model/market adapter with its own tests and data-quality gates.

## Acceptance tests

- Two agents with the same model/data lineage do not count as independent agreement.
- Agents cannot read peer outputs before their own result is persisted.
- Mismatched player, event, line, market, book, or settlement rules cannot be combined.
- One-sided or stale quotes cannot produce no-vig probability or +EV.
- Missing or conflicting injury data is visible and blocks claims that rely on it.
- A model without calibration evidence cannot create a verified +EV label.
- Scorecard missing dimensions remain visible; no silent weight redistribution.
- CS2 markets stay disabled until provider coverage and settlement are verified.
- UI never substitutes demo/sample output for missing live analysis.
- Existing user billing, credits, authentication, and production behavior remain unchanged.

## Scope and safety

Implement on `feature/player-props-engine-2-0` only. Do not merge or deploy as part of this phase. Do not change the MySQL/Drizzle architecture, Stripe, subscriptions, credits, balances, or authentication. Keep provider credentials in environment secrets, never source control.
