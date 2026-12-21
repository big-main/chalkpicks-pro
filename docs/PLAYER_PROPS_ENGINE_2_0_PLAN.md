# Player Props Engine 2.0 — Implementation Plan

## Goal

Expand the existing ChalkPicks Player Props feature across every sport actually supported by the application, while ensuring that every displayed market and recommendation is backed by verifiable source data.

This is an implementation plan, not a claim that new markets are already live.

## Findings from the current codebase

- `client/src/pages/PropBuilder.tsx` currently exposes NBA, NFL, MLB, and NHL only.
- `server/routers/tools.ts` restricts the `propBuilder` procedure to those same four sport keys.
- `server/services/dataService.ts` requests a fixed, short player-market list from The Odds API.
- The current `parsePlayerProps` implementation returns `generateRealisticProps(sport)` rather than parsing the provider response.
- `fetchPlayerProps` also generates realistic-looking props when the provider is missing, returns no usable data, or fails.
- The same data service contains generated fallback odds and scores. Those unrelated fallbacks must be assessed separately and must not be allowed to contaminate player-prop recommendations.
- The existing application uses MySQL with Drizzle. This work should preserve that database and existing account/subscription/billing behavior.

## Design principles

1. **No fabricated markets or picks.** If a provider has no current market, return an explicit unavailable/empty state with source and reason metadata.
2. **Separate statistics from betting lines.** Player statistics support projections; they are not proof that a sportsbook has posted a wagerable line.
3. **Sport-specific market registry.** Each market definition records sport, provider market key, display label, supported outcomes, required source fields, and availability status.
4. **Normalize provider data.** Preserve event ID, player identity, market key, line, outcome, price, bookmaker, provider update time, fetch time, and raw-source reference where possible.
5. **No unsupported +EV labels.** Calculate EV only when both sides of the same line can be paired and a defensible no-vig probability can be derived from adequate market coverage. Otherwise show the line and odds as unpriced/unrated.
6. **Freshness and provenance.** Mark stale, missing, or conflicting data explicitly; never silently replace provider errors with synthetic values.
7. **Sport-specific models, shared output contract.** Use different projection logic for basketball, football, baseball, hockey, soccer, tennis, MMA, college sports, and esports, while retaining a common prediction record format.
8. **Preserve production safety.** Work on this feature branch, run tests/build, and open a reviewable PR. Do not merge or deploy without a separate production-readiness check.

## Sport coverage matrix

The app's public-facing sport lists are inconsistent across documentation. Before enabling new selectors, establish the canonical supported-sport registry from actual routes, server capabilities, provider coverage, and tests.

Initial candidates found in repository references:

- NBA, NFL, MLB, NHL
- NCAAF, NCAAB
- Soccer
- MMA
- Tennis
- CS2/esports as an explicit expansion target based on current product use

A sport is not considered prop-enabled merely because it appears in marketing copy or a sport dropdown.

## Phased implementation

### Phase 1 — Data integrity and actual odds parsing

- Remove synthetic player-prop fallback from the prop request path.
- Parse the actual event/bookmaker/market/outcome response shape returned by the odds provider.
- Pair Over/Under outcomes only when player, market, line, and bookmaker match.
- Reject malformed prices, missing player descriptions, mismatched lines, and unsupported market keys.
- Return provider status, fetched timestamp, and unavailable reason alongside results.
- Add unit tests for valid markets, missing data, partial outcomes, stale data, provider errors, and multiple books.

### Phase 2 — Market registry and canonical sport list

- Define the canonical sport registry in one shared module.
- Define market metadata per sport and provider.
- Keep markets disabled until provider coverage and settlement/stat definitions are verified.
- Update the Prop Builder and tRPC input validation from the same registry to prevent frontend/backend drift.

### Phase 3 — Provider coverage

- Evaluate SportsDataverse JS as a TypeScript-compatible statistics adapter, not as a sportsbook-odds replacement.
- Reuse existing ESPN, API-Sports, BALLDONTLIE, CollegeFootballData, The Odds API, odds-api.io, and SharpAPI integrations where their actual coverage is verified.
- Evaluate PandaScore or another licensed esports provider for CS2 map/player statistics and settlement.
- Evaluate dedicated tennis, soccer, and MMA statistical sources.
- Record credentials and plan/entitlement requirements without exposing secrets or assuming paid access.

### Phase 4 — Projection and probability models

- Build sport-specific projections from verified player game logs, expected role/minutes, opponent context, injuries, pace/volume, and lineup status.
- Record model version, feature timestamp, projection, uncertainty, and probability.
- Calibrate probabilities on chronological holdout data; avoid random train/test leakage.
- Compare model probabilities with no-vig market probabilities and closing lines.

### Phase 5 — Backtesting and performance lab

- Store timestamped predictions and the exact line/price available when generated.
- Settle against verified final statistics and documented market rules.
- Report ROI, yield, hit rate, Brier score/log loss, calibration, CLV, sample size, and confidence intervals.
- Segment by sport, market, line range, price range, and model version.
- Do not use parlay win counts as evidence of individual-leg model quality.

## Acceptance criteria

- No generated/synthetic player prop can enter a user-facing prop result.
- A missing provider key, unsupported market, API error, or empty response produces an explicit unavailable state.
- Every displayed prop has a real event, player, market, line, bookmaker, odds, and source timestamp.
- Over/Under prices are paired only for identical player-market-line-book combinations.
- +EV is shown only when a documented probability method and adequate market sample support it.
- Frontend sport options and backend validation share one canonical registry.
- Unit tests cover provider success, provider failure, incomplete markets, and stale records.
- Typecheck, tests, production build, and the documented acceptance checks pass before merge.
- Existing subscriptions, credits, account records, and billing flows remain unchanged.

## Scope guardrails

- Do not migrate from MySQL/Drizzle to Supabase as part of this work.
- Do not change Stripe, subscriptions, paid tiers, credit pricing, user balances, or authentication.
- Do not add API keys to source control.
- Do not deploy or merge this branch until tests and production acceptance checks pass and the changes have been reviewed.
