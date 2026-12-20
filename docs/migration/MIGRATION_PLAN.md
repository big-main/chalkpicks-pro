# ChalkPicks: Off-Manus Migration Plan

Goal: keep chalkpicks.live online with zero downtime while moving off Manus
hosting onto low-cost infrastructure. Manus stays live until the new host
passes smoke tests and the domain has cut over.

Shared record: GitHub issue #85 (per ChatGPT's review). Log progress there too.

## Decisions (current, revisable)

| Piece                   | Choice                                                                                                                                                                                                         | Why                                                                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Canonical public domain | chalkpicks.live (apex). www.chalkpicks.live redirects to apex. chalkpicks.pro is retired and 308-redirects to .live                                                                                            | Verified in docs/DOMAIN_MIGRATION.md and app middleware. Earlier draft wrongly said .pro                                      |
| App hosting             | Google Cloud Run, container from existing Dockerfile, min instances 0                                                                                                                                          | Free allowance; app already sets trust proxy                                                                                  |
| Fallback host           | Always-on VPS (DigitalOcean $4-6/mo) if Cloud Run cannot hold WebSockets (socket.io) or background work                                                                                                        | ChatGPT review                                                                                                                |
| Database                | TiDB Cloud Starter (MySQL-compatible), keep mysql2 + drizzle mysql dialect                                                                                                                                     | No schema or driver rewrite. Supabase/Postgres rejected: would require a real port and Supabase Free pauses inactive projects |
| File storage            | Cloudflare R2 via existing @aws-sdk/client-s3                                                                                                                                                                  | Replaces Forge storage proxy                                                                                                  |
| Scheduled jobs          | APPROVED 2026-12-19: one Google Cloud Scheduler job calls POST /api/internal/scheduler/tick every 10 min. The tick runs whichever jobs are due (UTC schedule preserved). Each job takes a DB lock in job_locks | Free tier covers 3 Cloud Scheduler jobs; one tick needs only 1. Cloud Run scales to zero, so in-process timers stop           |
| Login                   | APPROVED 2026-12-19: nobody signs in through Manus. The website gets its own sign-in page, connected to Stripe. Manus OAuth is removed only after the audit and recovery checks pass                           | Removing auth to ease hosting risks locking out paying users; the audit decides the exact counts                              |
| Manus account           | Stays accessible during migration as a free-tier fallback. Paid plan cancelled only after the replacement is verified. Account and credentials are not deleted or revoked early                                | Approved 2026-12-19                                                                                                           |
| Frontend hosting        | Cloud Run serves everything. Vercel not used                                                                                                                                                                   | Vercel Hobby is non-commercial only                                                                                           |
| Telemetry               | CockroachDB stays an optional sidecar, off by default                                                                                                                                                          | Not the core DB                                                                                                               |

## Scheduler (server/scheduler.ts): the largest hidden work item

Confirmed: server/scheduler.ts runs setInterval/setTimeout loops inside the web
process. It covers:

- daily pick generation
- morning and evening result resolution
- daily digest emails
- closing-line capture every 10 minutes

Implemented on migration/off-manus (2a, 2026-12-19):

- server/_core/jobDispatcher.ts: job table, daily/interval due logic, DB lock
  (job_locks: name, locked_until, last_run_at; conditional UPDATE acquires),
  success-only last_run_at, retry on next tick after failure.
- POST /api/internal/scheduler/tick (Cloud Scheduler, every 10 min) and
  POST /api/internal/scheduler/jobs/:name (manual run, for staging tests).
  Both require x-scheduler-secret (SCHEDULER_SECRET, fails closed).
- SCHEDULER_MODE=external turns off the in-process timers in server/_core/index.ts.
  Default is unchanged, so Manus behaviour does not change until cutover.

Job map (UTC, unchanged from server/scheduler.ts):

| Job                  | Schedule     | Function                  |
| -------------------- | ------------ | ------------------------- |
| daily-picks          | daily 06:00  | runDailyPicksJob          |
| game-results-morning | daily 08:00  | runGameResultsJob         |
| game-results-evening | daily 20:00  | runGameResultsJob         |
| daily-digest         | daily 13:00  | sendDailyDigestToAllUsers |
| closing-line         | every 10 min | runClosingLineJob         |

Behaviour differences (deliberate):

- A daily job fires on the first tick at or after its hour (within 10 minutes),
  not only at minute 0. If the service was down, it catches up.
- A failed run is retried on the next tick. Previously it waited until the next day.

Still open before cutover (blockers):

- daily-digest and daily-picks resend to everyone if a run fails part-way. Needs a
  per-recipient, per-day send ledger before retries are safe for email.
- startLiveDataStreaming (server/_core/liveDataStreamer.ts) is a continuous
  in-process stream. It also needs to run somewhere that stays on, or move out.
- Observability: logs are per-run; no metrics or alerting yet.

## Manus / Forge coupling inventory (from code audit, 2026-12-19)

Forge (BUILT_IN_FORGE_API_URL / _KEY) is used by these modules:

- server/_core/llm.ts (26 refs): LLM fallback. Replace with direct provider keys (Gemini, OpenRouter, Grok) that already exist in the fallback chain
- server/_core/imageGeneration.ts (8): image generation. Replace or disable
- server/_core/dataApi.ts (7): Manus data API. Replace or disable per feature
- server/_core/voiceTranscription.ts (8): speech-to-text. Replace or disable
- server/_core/map.ts (4) and client/src/components/Map.tsx (5): maps. Replace or disable
- server/_core/notification.ts (5): owner notifications. Check which provider it uses
- server/_core/heartbeat.ts (15) and server/routers/heartbeat.ts: Manus heartbeat. Remove; replace with dispatcher health check
- server/_core/storageProxy.ts (11) and server/storage.ts (4): /manus-storage proxy. Replace with R2 presigned URLs
- server/_core/env.ts: Forge env reads
- server/_core/app.ts: registers storage proxy, staging URL (https://chalkpicks.manus.space/api)

Auth:

- server/_core/oauth.ts: hardcodes https://chalkpicks.live/api/oauth/callback; OAUTH_SERVER_URL, VITE_OAUTH_PORTAL_URL, VITE_APP_ID
- client/src/pages/Login.tsx, Navbar.tsx: OAuth login buttons
- Existing tests to read before changing: server/oauthRecovery.test.ts, server/canonicalDomain.test.ts, server/deploymentRetirement.test.ts

Handlers that may call Forge or Manus-only services (check each):

- server/handlers/: arbitrageRefreshHandler, twitterPostHandler, discordPostHandler, dailySocialPostHandler, blogContentHandler, welcomeDripHandler, weeklyNewsletterHandler, telegramPickHandler, quotaResetHandler, cloudSyncHandler, cacheWarmupHandler
- server/routers/blog.ts, server/routers/quant.ts, server/routers/assistant.ts, server/_core/pick-ledger.ts, server/_core/indexnow.ts, server/prerender.ts, server/workerRoutes.ts

Ollama: cloud-computer/ (worker.mjs, setup.sh) runs on the Manus cloud computer. Site falls back to hosted models if OLLAMA_API_URL is down. Needs a new home or a disabled state.

Hardcoded domains: about 118 chalkpicks.live references, plus SYNC_WORKFLOW.md still says .pro for canonical tags (contradicts DOMAIN_MIGRATION.md). Reconcile before cutover.

External services to recheck (ChatGPT review): November 14 integration audit lists upstream credential and plan issues. A host move will not fix expired keys, restricted plans, or inactive webhooks.

## Phases and owners (proposed; confirm)

- [ ] 0. Protect data (USER): confirm Manus renewal date; export TiDB dump, Manus storage files, production env vars, and account/payment records
- [ ] 1. Accounts (USER): Google Cloud project + billing + budget alert; TiDB Starter; Cloudflare R2 bucket; start domain transfer
- [ ] 2. Code on migration/off-manus (CLAUDE):
  - [x] 2a. Split scheduler into dispatcher + job endpoints with DB locks. Done on branch; tests and build pass; not deployed. Send-ledger blocker remains for digest/picks email
  - [ ] 2b. Replace Forge LLM fallback with direct provider keys
  - [ ] 2c. Replace storage proxy with R2 presigned URLs
  - [ ] 2d. Replace or disable image, data API, voice, map, notification, heartbeat
  - [ ] 2e. Auth: keep email/password; keep OAuth users until recovery verified. Do not remove OAuth until decided
  - [ ] 2f. Fix canonical domain references and SYNC_WORKFLOW.md
  - [ ] 2g. Build, typecheck, test, and Docker build pass
- [ ] 3. Database (TBD): TiDB instance, drizzle migrations, import dump, verify row counts
- [ ] 4. Staging (TBD): Cloud Run test URL. Test account recovery, subscriptions and premium access, picks board, tools, uploads, emails, every scheduled job run once, Stripe test-mode checkout and webhook (Stripe CLI), WebSocket reconnect
- [ ] 5. Cutover (TBD): lower DNS TTL; point chalkpicks.live at Cloud Run; keep Stripe webhook path /api/stripe/webhook and move its signing secret; keep .pro 308 redirects
- [ ] 6. Watch 48h, then retire Manus (USER)

## Open questions

- RESOLVED: Manus stays on its free tier as a fallback; paid plan cancelled after verification.
- RESOLVED: domain is past the 60-day transfer lock.
- RESOLVED: nobody signs in through Manus. Website gets its own Stripe-connected sign-in.
- RESOLVED: owner split approved (ChatGPT: architecture, account setup, research, integration review, independent validation. Claude: code, tests, migrations, deployment config. User approves production changes and spending).
- Manus renewal or cutoff date (still needed for the data-protection step)
- Which live database is in use: Manus-managed or external?
- OAuth audit: run scripts/audit-oauth-users.mjs against the live database (read-only, counts only). Not yet run: no DATABASE_URL in the build sandbox.
- Which host runs the quant sidecar (RAILWAY_QUANT_SERVICE_URL is set; not on Manus)?
- TiDB free-tier quota conflicts across TiDB's pages (5 GiB vs 25 GiB row storage). Check the live pricing page before relying on it.

## Separate track (not part of hosting migration)

ChatGPT's review found quant gaps to fix later, not during cutover:

- ev.screen uses multiplicative devigging and one sharp reference; Power/Shin and worst-case paths are not wired in
- prop pricing prices the Over side only
- push probability is reported but EV does not branch for whole-number lines
- Elo and backtesting depend on the optional remote sidecar
- December 11-12 prop reports are historical screens, not verified pregame forecasts. Do not load into the prediction ledger without original prices, timestamps, and features
- PR #87 is already merged (immutable prop snapshots, model predictions, settlement records, holdout evaluation). The production DB migration is not confirmed applied

## Handoff log (append results from each contributor)

- 2026-12-19 (Claude): created branch migration/off-manus, wrote this plan, audited Forge/Manus coupling. No code changes, nothing committed or pushed.
- 2026-12-19 (ChatGPT review, pasted by user): confirmed canonical domain is .live (my earlier .pro was wrong); scheduler is in-process and must be split; Forge is broader than LLM+storage; OAuth recovery needed before removal; Supabase rejected; Vercel not production; Cloud Scheduler dispatcher suggested; quant track separated.
- 2026-12-19 (Claude, 2a scheduler): added server/_core/jobDispatcher.ts (+ .test.ts), edited server/_core/app.ts (registerJobRoutes), server/_core/index.ts (SCHEDULER_MODE gate), server/scheduler.ts (export runGameResultsJob), scripts/audit-oauth-users.mjs (read-only audit, counts only). Tests: dispatcher + schedule tests pass; full suite 60 files / 374 tests pass, 83 skipped (live-credential gated); pnpm check and pnpm build pass. Not committed, not pushed, not deployed. Blockers: email send ledger; live-stream placement; OAuth audit numbers not yet collected (needs DATABASE_URL).
- Owner note for ChatGPT: the audit script needs a DATABASE_URL from the live environment. Please run it read-only and paste the printed counts (no credentials). Also review the job table design in server/_core/jobDispatcher.ts.
