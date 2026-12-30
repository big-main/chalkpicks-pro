# Advanced Research Ecosystem — ChalkPicks Integration Decision

**Status:** selective adoption plan  
**Scope:** ChalkPicks sports analytics and research only  
**Target branch:** `migration/render-cutover-readiness`

## Decision

Do not reproduce the infographic as a collection of integrations. Most listed platforms solve unrelated academic, cyber-reconnaissance, or infrastructure problems. Adopt only capabilities that improve source-backed sports research, provenance, account security, or operating cost without weakening data freshness.

## Adopt

### 1. Academic discovery as a research-only source

Use existing research connectors/workflows (Consensus and Scite where available) to locate and assess peer-reviewed work on forecasting, calibration, sports statistics, injury-reporting processes, market microstructure, and model evaluation.

- Treat papers as methodological evidence, not as live game, lineup, injury, odds, or market data.
- Store citation metadata, DOI/URL, publication date, study population, limitations, and the exact claim supported.
- Require human/source review before a finding changes a production model.
- Do not scrape Scholar, JSTOR, ScienceDirect, IEEE Xplore, ACM, SpringerLink, or PubMed pages to bypass access controls, search caps, or licensing. Use permitted APIs, institutional access, or source-provided exports.

### 2. Historical web archive — narrow use

Use the Wayback Machine only to recover or compare public historical versions of ChalkPicks-owned pages, public rules pages, or public documentation when a source's history matters. Archived content is not authoritative for current odds, current rules, injuries, lineups, or availability. Preserve archive timestamp and original URL; label it historical.

### 3. AI prompt structure and safe caching

Keep the current server-side provider abstraction and optional LiteLLM routing. Do not add Amazon Bedrock solely to obtain prompt caching; ChalkPicks does not currently use Bedrock.

Use stable system instructions and reusable schemas before request-specific evidence. Cache only deterministic, non-sensitive, reusable research material with explicit versioning and bounded TTLs. Dynamic odds, injuries, lineups, current market quotes, pick recommendations, EV, model outputs tied to live inputs, and account-specific responses must not be served from a generic long-lived prompt cache. Cache keys must include model/provider, prompt/schema version, tenant/scope where relevant, and all material input snapshot IDs or hashes. Invalidate on source/model/prompt version changes. Measure hit rate, staleness, latency, and cost; fail open to fresh computation if cache is unavailable.

The repository already contains an in-memory LLM response cache and a Redis prompt-cache helper. Audit their actual call sites and TTL behavior before expanding usage. The Redis helper's 24-hour default is not suitable for live sports or market information without a domain-specific freshness contract.

### 4. Security monitoring — optional, not a sports-data feature

A breach-notification service such as Have I Been Pwned may be considered later for account-security workflows only, using a privacy-preserving supported API and clear user consent. It must never be used to enrich sports profiles, identify bettors, or infer sensitive attributes. This is not a migration blocker and should not delay launch.

## Explicitly exclude

- Facial recognition search and social-graph profiling.
- Geospatial shadow analysis or tracking individuals.
- Shodan/Censys host reconnaissance as a customer-facing research feature. Infrastructure security checks belong in a separate authorized security process.
- Tor/dark-web discovery, onion filtering, private/paywalled portal indexing, credential or personal-data collection.
- Scraping academic search engines or bypassing search limits, paywalls, robots controls, or provider terms.
- PubMed/medical-record data as player injury intelligence. Use official league/team availability reports and permitted sports feeds; do not infer diagnoses.
- Amazon Bedrock-specific prompt caching until there is a measured provider/business case to move workloads to Bedrock.
- AnythingLLM as a new production dependency. It overlaps with the existing provider abstraction and adds another service, permission surface, and operational burden.

## Implementation order

1. Keep research citations and evidence summaries in the existing AI Research Library; add no new paid research provider during the Render cutover.
2. Review `server/_core/llm.ts` and `server/services/promptCache.ts` for cache scope, key completeness, TTL, tenant isolation, and live-data contamination.
3. Add tests proving live odds/injury/lineup/pick results cannot be returned from a stale generic cache.
4. Reuse permitted research connectors for literature discovery; save source metadata and limitations with every research claim.
5. Consider Wayback only for historical public-page provenance.
6. Defer optional account breach monitoring until core deployment, authentication, and billing are stable.

## Acceptance criteria

- No new paid provider, database, or production secret is required.
- No restricted scraping, credential collection, personal profiling, or dark-web collection is introduced.
- Current sports data always obey source-specific freshness gates and abstains when stale or missing.
- Every research claim can be traced to a permitted source and its limitations.
- Cache failures never block fresh calculations; stale cache entries never override live source freshness.
- No change to Stripe, Firebase email/password or Google sign-in, TiDB/MySQL, Render, or R2 architecture is required by this decision.
