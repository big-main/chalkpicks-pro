# Polymarket and odds-source expansion plan

**Status:** implementation specification; no provider credentials, production adapters, paid plans, or production deployment are implied by this document.

## Repository baseline (verified)

The current application is React + Express/tRPC with MySQL + Drizzle. Existing data integrations include ESPN, API-Sports, The Odds API, odds-api.io, SharpAPI, CollegeFootballData, and BALLDONTLIE. Reuse these adapters and the existing provider-health/admin infrastructure before adding overlapping vendors. Do not introduce Supabase/PostgreSQL or a second datastore as part of this work without an explicit architecture decision.

Relevant existing code and plans:

- `server/services/dataService.ts`
- `server/services/globalDataSite.ts`
- `docs/SPORTS_DATA_PIPELINE.md`
- `docs/AI_RESEARCH_LIBRARY.md`
- `docs/research/09-line-movement.md`
- `docs/research/10-prediction-market-inefficiencies.md`
- `docs/EXTERNAL_INTEGRATIONS.md`

The existing repository documentation identifies provider entitlement failures (including SharpAPI premium endpoints) and requires them to remain visible. Never interpret an empty response, 401, 403, quota error, or skipped live check as successful coverage.

## Recommended source portfolio

### Odds and market consensus

1. **Existing The Odds API** — retain as a broad odds/score feed; verify plan coverage and market-level timestamps.
2. **Existing odds-api.io** — retain as a secondary odds source; verify the active key, plan, permitted use, supported markets, and latency.
3. **OpticOdds** — evaluate as the preferred premium streaming/coverage candidate for bookmaker odds, props, injuries, lineups, and historical prices. Add only after commercial terms, sport/market coverage, rate limits, and credentials are confirmed.
4. **OddsPapi** — evaluate as a supplementary aggregation source. Confirm actual US bookmaker coverage and whether its prices are independent of other feeds.
5. **SharpAPI** — keep only the currently authorized endpoints. Premium EV/arbitrage/game-state functionality is not available unless the provider returns successful entitlement checks.

Do not purchase subscriptions or assume advertised coverage is enabled. Build provider capability discovery and admin-visible entitlement checks first.

### Scores, schedules, lineups and statistics

- ESPN and official league/team sources: schedule, game state, official lineup/inactive confirmation and news, subject to access and redistribution terms.
- API-Sports: broad supplemental sport coverage and availability data.
- CollegeFootballData: college football-specific advanced data.
- BALLDONTLIE: use only for leagues, endpoints and account plan actually enabled.
- SportsDataIO: evaluate as a paid, contract-governed supplemental feed if coverage gaps justify the cost.
- TheSportsDB: metadata/branding only; not a score or odds authority.
- Tennis: evaluate API-Tennis or another licensed ATP/WTA/ITF source.
- MMA: UFCStats for historical public statistics; do not treat it as a live odds feed.

### Esports

- PandaScore: first candidate for structured CS2, LoL, Valorant and other esports fixtures/results/statistics; confirm prop-level coverage and commercial rights.
- GRID and Abios: evaluate for professional esports data, live match states, maps, player performance and roster coverage.
- OpenDota: useful supplemental Dota 2 statistics and match data; not a universal esports feed.
- Liquipedia: human-maintained tournament/roster context only; respect site terms and do not scrape aggressively.

Esports data must normalize game/map/series numbering, best-of format, team substitutions, match pauses, forfeits, and settlement rules. Do not infer that a listing marked WATCH is tradable.

## GitHub repositories worth evaluating (reference implementations, not production dependencies)

- `odds-api/odds-api` — OpenAPI contract, TypeScript/Python SDKs, examples, MCP and mock mode. Useful for studying normalized odds workflows and contract tests. Its hosted API is a separate commercial service; do not assume it is the same as The Odds API or free.
- `DanielTomaro13/sportsdata-mcp` — broad provider-adapter catalogue and capability-based routing; useful as a discovery/reference catalogue. It includes bookmaker action capabilities: ChalkPicks must not enable or import bet-placement tools. Keep our system strictly read-only.
- `kevbowl/odds-fetcher` — useful reference for scheduled multi-league polling, validation gates, deduplication and file snapshots. Review licence, security, maintenance, source terms and architecture before borrowing code.
- `sportsdataverse/oddsapiR` — R wrapper useful for research/backtesting workflows, not a runtime TypeScript dependency.
- `JacobiusMakes/awesome-sports-betting-data` — provider/dataset directory for ongoing discovery; verify each provider independently.

Before adopting any code: pin a reviewed commit, inspect LICENSE and dependency tree, run secret/dependency scans, review outbound network behavior, check maintenance/release history, and port only the minimal required adapter logic. Never copy credentials, scrape restricted sites, or bundle an MCP server with broad write/trading tools into production.

## Polymarket US execution-price authority

Polymarket US must remain the sole source of its own executable prices and market state. International Polymarket, Kalshi, sportsbook consensus, search snippets, and cached listings are comparison/context sources only.

For each candidate, use the documented Polymarket US endpoints permitted by the account/API terms to obtain:

- canonical market/contract and outcome identifiers;
- open/tradable/suspended/closed state and settlement rules;
- best bid and best ask, with exchange/provider timestamp;
- Level 2 depth and cumulative size at each price level;
- recent trade only as context, never as a substitute for ask;
- fee schedule and applicable fee calculation;
- event start/status/period/clock if exposed by the authoritative feed.

If best ask, status, or depth cannot be fetched and validated, the contract is **not actionable**. Do not substitute midpoint, last trade, a multiplier scraped from a listing, or a quote from another jurisdiction.

## Canonical data and matching

Extend the existing Drizzle schema only after inspecting current tables/migrations. Keep UTC timestamps and append-only point-in-time snapshots. Each quote/input should include:

- provider and provider record ID;
- canonical event, participant, market, outcome and line/period IDs;
- jurisdiction, bookmaker/exchange and source class;
- source timestamp, received timestamp, quote age and sequence/version where available;
- raw payload hash/reference subject to licensing and retention terms;
- status/suspension and source verification state;
- mapping confidence and conflict flags.

Match events by stable provider IDs wherever possible. Fuzzy team-name/time matching may propose a match but must not silently certify one. Reject ambiguous teams, incompatible periods, mismatched player identities, wrong event dates, duplicate records, and impossible timestamps.

## Consensus and probability methodology

- Convert bookmaker odds to implied probabilities and remove vig only across a complete, mutually exclusive market with consistent rules and timestamp.
- Group correlated providers and underlying feeds; do not count multiple resellers of the same upstream price as independent votes.
- Prefer a documented sharp/reference market when coverage is adequate; otherwise show a weighted consensus with provider count, dispersion and exclusions.
- Model probabilities must be generated independently of the Polymarket quote being evaluated. Preserve model version, features/data cutoff, calibration cohort, sample support and uncertainty interval.
- For multi-outcome markets, normalize only outcomes that form a complete exhaustive set. Preserve draw/void/push semantics and contract settlement rules.
- Compare model probability with the **executable ask** for a buy decision. Report gross probability edge separately from expected return.
- Compute expected value after fee, spread, depth-based VWAP/slippage and any settlement/void mechanics that can be quantified. If a cost is unknown, mark net EV unavailable and do not rank it as a qualifying pick.
- Do not use an arbitrary universal minimum edge. Calibrate thresholds by sport/market and include uncertainty; a candidate must remain positive under a conservative probability/cost interval.

## Freshness, conflict and fail-closed rules

Use category-specific TTLs based on provider SLAs and measured latency. Starting operational targets (to be tuned from actual feed contracts):

- Polymarket executable book/status: refresh immediately before evaluation; target <= 2 seconds for live markets where the API supports it.
- Live score/clock: target <= 10 seconds when a live feed supports it.
- Pre-match odds: target <= 60 seconds or stricter provider SLA.
- Injury/lineup: retain publication and retrieval times; recheck close to start and on official updates.
- Static team/player metadata: longer TTL, versioned.

These are proposed internal targets, not promises made by vendors. Feed heartbeat is not a quote update. Stale, suspended, crossed/invalid, thin, incomplete or conflicting data must create an explicit exclusion reason.

## Reliability and operations

- Provider adapters must implement timeouts, bounded retries with jitter, circuit breakers, per-provider quotas, idempotency and distributed job locks.
- Keep API keys server-side in the deployed environment secrets (Render); never commit keys or expose them through Vite/client variables.
- Add per-provider health: last success, latency, freshness, quota remaining, error class, capability/entitlement state and coverage gaps.
- Persist immutable odds/order-book snapshots only where contracts permit. Retain model run and pick audit records for walk-forward evaluation.
- Test adapters against recorded sanitized fixtures and provider contract schemas. Add deterministic tests for stale quotes, status transitions, duplicate events, partial books, zero depth, fees, three-way normalization, void rules and provider outages.
- Do not add every source to every request. Use scheduled discovery, targeted refresh and websocket/SSE streams only where contract and infrastructure support them.
- Keep all workflows read-only: no sportsbook login, wager placement, Polymarket order submission, wallet connection or automated trading.

## Rollout gates

1. Audit and test the existing The Odds API, odds-api.io, ESPN, API-Sports, CFBD, BALLDONTLIE and SharpAPI adapters; report actual plan/entitlement coverage.
2. Implement a provider capability/coverage registry and common normalized quote contract.
3. Add one additional odds vendor only after a measured gap is demonstrated; OpticOdds is the first candidate, OddsPapi second.
4. Add PandaScore for esports, then evaluate GRID/Abios only for uncovered live/map/player fields.
5. Implement Polymarket US BBO/L2/status/fee adapter and quote-age gate.
6. Add event identity reconciliation, source independence grouping and conflict dashboard.
7. Add calibrated consensus/model comparison and cost-aware net-EV calculation.
8. Add historical replay, CLV, Brier/log loss, calibration curves, coverage and false-positive monitoring.
9. Enable user-facing ranked picks only after tests and a shadow-mode period pass.

## Acceptance criteria

- No fabricated event, score, quote, injury, lineup, odds history or fallback recommendation.
- Every displayed price includes source, jurisdiction, market/outcome ID and timestamp.
- Every actionable Polymarket candidate has a current executable ask and validated open state.
- Liquidity and cost estimates identify observed versus estimated values.
- Provider outages and conflicts are visible; they never silently become empty-success responses.
- No pick qualifies when required execution costs or core evidence are unavailable.
- All changes pass typecheck, lint, unit/contract tests and production build; production deployment is separately verified.
