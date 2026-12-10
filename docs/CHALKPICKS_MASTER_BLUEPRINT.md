# ChalkPicks Master Blueprint

**Status:** Active engineering source of truth  
**Repository:** `big-main/chalkpicks-pro`  
**Production branch:** `main`  
**Canonical domain in the current codebase:** `https://chalkpicks.live` (the current `canonicalDomainRedirect` sends `.pro` hosts to `.live`; do not change this without a verified domain cutover decision).

## Architecture decisions

- Keep the existing Express/tRPC + React/Vite architecture. Do not introduce a second Next.js application or an unverified external content API.
- Keep the existing database-backed sitemap, server-side SEO injection, FAQ parser, IndexNow integration, learn-page content, CLV tracker, performance page, and public SHA-256 Pick Ledger. Improve these in place.
- Individual `/picks/:id` detail pages remain excluded from the sitemap while they are paywall-gated and `noindex`. Do not re-add them until their indexing policy changes.
- Use only verified live odds/data and licensed or permitted sources. Do not expose downloadable raw sportsbook feeds or use restricted NBA.com statistics.
- Marketing may describe capabilities, but must not state fixed win rates, guaranteed outcomes, fabricated streaks, or unsupported sportsbook counts.

## Tier 1 — Discoverability and stability

- [x] Dynamic `/sitemap.xml` merges static SEO routes and published DB articles; 15-minute cache; static fallback on failure.
- [x] Sitemap includes only published articles; `/sitemap-blog.xml` now filters to published posts.
- [x] Centralized IndexNow helper and key-verification route; 32-character key configured in the application and matching public key file.
- [x] Blog-generation handlers now use the shared IndexNow helper and invalidate the sitemap cache after publishing.
- [x] External AI integration tests use bounded request timeouts and defer provider 429/5xx conditions.
- [x] Odds API integration test distinguishes transient 429/5xx/network failures from invalid credentials and other client errors.
- [ ] After deployment, validate crawler HTML, canonical tags, sitemap responses, IndexNow key URL, Google Rich Results, Search Console, and Bing Webmaster Tools.

## Tier 2 — Content engine and compliance

- [x] Four evergreen learning hubs exist: closing line value, no-vig odds, Kelly criterion, and line movement.
- [x] FAQ parser and `FAQPage` JSON-LD are present in server-side SEO injection; generated content prompts now require three Q/A pairs.
- [x] Generated articles are instructed to include links to `/clv-tracker`, `/line-movement`, and `/bet-calculator`, and must not invent injuries, line movement, sources, or historical performance.
- [x] Shared responsible-gambling disclosure helper ensures public generated articles carry 21+, not-a-sportsbook, and 1-800-GAMBLER disclosures.
- [x] Admin-generated articles enter the draft workflow rather than bypassing the publication gate.
- [x] Added unit tests for the disclosure helper.
- [ ] Confirm licensed injury-data adapter before replacing any current feed.

## Tier 3 — Retention and trust

- [x] Public `/verify` ledger and `/verify/:hash` verification flow exist; hashes are SHA-256 and ledger rows are designed to be immutable after lock.
- [x] Ledger lock now requires an exact future event start; date-only approximations are rejected, and scheduler picks are deactivated if the pre-game lock fails.
- [x] Manual AI pick generation now requires a fresh upcoming schedule/market snapshot, uses supplied moneyline prices, calculates edge against no-vig market probability, and publishes only after a successful ledger lock.
- [x] Public `/performance` and `/ai-leaderboard` now read settled public ledger entries; ROI excludes rows without locked odds and exposes its sample size, while CLV is reported only where available.
- [x] Scheduled pick generation selects only supplied provider market outcomes, computes expected value from the actual American price, and activates a pick only after its pre-game hash is committed.
- [x] Closing-line capture matches the same market selection and point near event start; missing quotes remain null rather than being filled with synthetic zero CLV.
- [x] `/performance` page and CLV tracking components exist; verify production data and ledger migration before making public performance claims.
- [x] Weekly newsletter now includes a CLV digest sourced directly from public `pick_ledger` rows when available; missing ledger data is non-fatal.
- [x] Dynamic pick-card generator uses ChalkPicks neon-on-dark colors and XML-escapes user-supplied SVG text.
- [x] Legacy directory kits with conflicting pricing, provider counts, and vendor claims are superseded by `docs/directory-submissions.md`.
- [ ] Add/verify URL-addressable per-article and per-pick OG image tags; current generator is a tRPC image-generation mutation.
- [ ] Verify n8n publish webhook, social distribution nodes, and newsletter cron in the live automation workspace.

## Tier 4 — Phase 2 product expansion

Do not begin until Tier 1–3 deployment checks pass:

1. Free-bet converter and middles finder inside the existing calculator hub.
2. Product analytics for Home → Pricing → Checkout and metered upgrade prompts.
3. Strategy Builder and backtester with explicit historical-data coverage, transaction-cost assumptions, and reproducible results.

## Marketing and directory rules

- Use `https://chalkpicks.live` consistently while it remains the canonical domain in production code.
- Use the current Stripe checkout/pricing configuration as the source of truth for plan names and prices; re-verify before every directory submission.
- State 10+ sportsbooks only while the live odds adapter confirms that coverage.
- Lead with verifiable pre-game Pick Ledger, CLV methodology, +EV tools, and free calculators.
- Never use 92% win-rate claims, guaranteed-win language, fabricated streaks, or claims unsupported by a dated public sample.
- Directory and community distribution must be value-first; no unsolicited link drops or spam.
- Public footer/disclosures: information and analytics platform, not a sportsbook; no wagers accepted or placed; 21+ or local legal age; 1-800-GAMBLER.

## Deployment acceptance checklist

- `pnpm check`
- `pnpm test`
- `pnpm build`
- `GET /health` returns 200.
- `GET /sitemap.xml` returns valid XML with canonical URLs and published posts only.
- `GET /<INDEXNOW_KEY>.txt` returns the exact key as `text/plain`.
- `GET /blog/<published-slug>` returns server-rendered article HTML and Article JSON-LD; FAQPage appears only with at least two valid FAQ pairs.
- Draft posts are not publicly indexed; generated public posts carry the complete disclosure.
- `/verify` and `/verify/:hash` resolve against production ledger data; no mock records.
- `/performance` metrics reconcile to settled database/ledger records.
- Check domain variants and redirects before submitting directory listings.

**Change control:** All implementation work is proposed through a PR targeting `main`. Do not push experimental rewrites directly to production or merge unverified domain, pricing, or data-provider changes.
