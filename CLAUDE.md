# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ChalkPicks Pro — an AI-powered sports betting analytics platform (React + tRPC + MySQL). See `README.md` for the product feature list, subscription plans, and tech stack summary.

## Commands

```bash
pnpm install         # install deps (packageManager is pinned to pnpm — do not use npm/yarn)
pnpm dev              # start dev server (tsx watch) on :3000, falls back to next free port
pnpm build            # vite build (client) + esbuild bundle (server) -> dist/
pnpm start            # run production build (dist/index.js)
pnpm check            # tsc --noEmit — run this after any non-trivial change
pnpm lint             # eslint (flat config) — keep at 0 errors
pnpm test             # vitest run, all *.test.ts under server/
pnpm format           # prettier --write .
pnpm db:push          # drizzle-kit generate && drizzle-kit migrate
```

Run a single test file: `pnpm vitest run server/kalshi.test.ts`
Run tests matching a name: `pnpm vitest run -t "arbitrage"`

`pnpm check` (TypeScript, `strict: true`), `pnpm lint` (ESLint flat config), and `pnpm format` (Prettier) are the static gates. Vitest config only picks up `server/**/*.test.ts` — client code has no test runner configured.

Test files that call live external providers (SharpAPI, Ahrefs, PageSpeed, Discord webhooks, scheduler secret probes) are excluded from the CI `pnpm test` step; run them only with real credentials.

## Architecture

**Monorepo layout, single Express process serves both API and client:**

- `server/_core/index.ts` is the entrypoint. It wires up webhooks (raw body, registered _before_ JSON body parsers), security middleware, compression, the tRPC handler at `/api/trpc`, a `/health` check, a public OpenAPI/Scalar doc at `/openapi.json`, and (in production) static file serving for the built client. In dev, `server/_core/vite.ts` mounts Vite as middleware for HMR.
- `server/routers.ts` is the tRPC root router (`appRouter`) — it composes every feature router from `server/routers/*.ts` plus an inline `auth` sub-router (register/login/logout/onboarding) that manages session cookies directly via `sdk.createSessionToken`/`bcrypt`.
- `server/_core/trpc.ts` defines the procedure tiers used across all routers: `publicProcedure`, `protectedProcedure` (any logged-in user), `adminProcedure` (`role === 'admin'`), `premiumProcedure` (any non-free subscription), `proProcedure` (monthly/yearly only). Pick the narrowest tier that satisfies the endpoint's access requirement.
- `server/_core/context.ts` builds the per-request tRPC context; auth is resolved via `sdk.authenticateRequest` and failures degrade to `user: null` rather than throwing, since most procedures are public.
- Path aliases (`@` -> `client/src`, `@shared` -> `shared`) are declared three times independently and must stay in sync: `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`.

**Client** (`client/src/`): React 19 + Wouter routing, all defined in `App.tsx`. Only `Home` and a handful of above-the-fold components are eager-loaded; every other page is `lazy()`-imported for code splitting — follow this pattern when adding new pages. tRPC access goes through `client/src/lib/trpc.ts` (`createTRPCReact<AppRouter>()`), which imports the server's `AppRouter` type directly for full end-to-end type safety — never hand-write client-side API types.

**Data layer**: `drizzle/schema.ts` is the single source of truth for the MySQL (TiDB) schema; `drizzle/relations.ts` holds relational config. `server/db.ts` exposes query helpers (`getDb()`, `getUserByEmail`, etc.) — routers should go through these helpers or `getDb()` + Drizzle query builder rather than raw SQL. Migrations live in `drizzle/*.sql`, generated via `pnpm db:push`.

**Background jobs**: `server/scheduler.ts` drives daily pick generation and result resolution (`startScheduler`, wired up in `index.ts` when `ENABLE_BACKGROUND_JOBS` is not `"false"`). `server/handlers/*` hold scheduler-invoked handlers (arbitrage refresh, cache warmup, social posts, newsletters, welcome drip, blog content, third-party blog sync, quota reset). On Render these are triggered externally by `.github/workflows/scheduled-jobs.yml` calling `/api/scheduled/*` with `SCHEDULER_SECRET` and `/api/internal/scheduler/tick` with `x-scheduler-secret`; each handler logs the generic `x-scheduler-job` header. `server/_core/liveDataStreamer.ts` + `server/websocket.ts` push live updates over WebSocket/Socket.IO.

**AI picks**: `server/_core/llm.ts` wraps LLM calls (Claude for deep analysis, OpenAI for summaries — see `.env.example` for `ANTHROPIC_API_KEY`/`OPENAI_API_KEY` and the hosted gateway `AI_API_URL`/`AI_API_KEY`; the legacy `BUILT_IN_FORGE_API_*` names are still read as aliases). `server/scheduler.ts` has a `DEV_FALLBACK_MATCHUPS` list explicitly gated to dev-only use — production must never publish picks for fabricated games; real slates come from `server/services/dataService.ts` (Odds API) filtered against a `MOCK_EVENT_ID` regex to keep mock data out of paid content.

**External integrations**: Stripe (`server/webhook.ts`, `server/routers/subscription.ts`), PayPal (`server/paypal-webhook.ts`), Kalshi prediction markets (`server/_core/kalshi.ts`), SendGrid email (`server/email.ts`), Twilio SMS (`server/routers/sms.ts`), web push (`server/services/pushNotifications.ts`), Open-Meteo weather (no key required).

**Shared code** (`shared/`): `shared/const.ts` (cookie name, TTLs, shared error message strings), `shared/types.ts`, `shared/utils.ts`, `shared/_core/errors.ts` (custom error classes like `ForbiddenError`) — importable from both server and client via the `@shared` alias.

**Betting math** (`shared/oddsMath.ts`): the canonical, dependency-free wagering-math module — no-vig/devig fair probabilities, expected value, Kelly staking, closing line value, and odds-format conversions. Powers the `oddsMath` tRPC router (`server/routers/oddsMath.ts`: `devig`/`evScreen`/`clv`) behind the +EV finder and calculators. Put new betting math here (not scattered across routers); it's covered by `server/oddsMath.test.ts`.

## Notes

- `JWT_SECRET` is required at boot — the server throws immediately in `startServer()` if it's unset.
- Session auth: every login path issues the same signed JWT cookie (`sdk.createSessionToken` in `server/_core/sdk.ts`, `jose` for signing). Customers sign up and log in with Firebase Auth (email/password or Google), and the browser posts the ID token to `POST /api/auth/firebase` (`server/_core/firebaseAuth.ts`), which requires a verified email, finds or creates the user, and issues the session. An existing email/password account with the same email is linked only after its owner enters the current password (`PasswordLinkError` in `firebaseAuth.ts`); the link is stored in `openId` so the password is not asked again. The older `auth.register` / `auth.login` procedures (bcrypt, `server/routers.ts`) still exist for existing password accounts. Manus OAuth was removed: there is no `/api/oauth/*` route and the login page shows only Firebase sign-in (email/password and Google).
- `pnpm.overrides` and `pnpm.patchedDependencies` in `package.json` pin `tailwindcss`'s nested `nanoid` and patch `wouter@3.7.1`, and the `overrides` also force security-patched versions of several transitive deps (`fast-xml-parser`, `tar`, `form-data`, `lodash`/`lodash-es`, express's `path-to-regexp`) — be aware these exist if you touch those deps.
- **Deployment**: the migration branch is **`free`**. `render.yaml` defines one Docker web service (`chalkpicks`, root `Dockerfile`, health check `/health`, `autoDeploy: false`) that serves the API and built client from one Express process. Cloudflare R2 stores uploads (`STORAGE_BACKEND=r2`; legacy `/manus-storage/*` URLs sign the object from R2 at the same key), Firebase Auth handles all hosted sign-in (`FIREBASE_PROJECT_ID`), and GitHub Actions (`.github/workflows/scheduled-jobs.yml`) calls `/api/scheduled/*` with `SCHEDULER_SECRET` and `/api/internal/scheduler/tick` with `x-scheduler-secret` while the web service keeps `ENABLE_BACKGROUND_JOBS=false`. Scheduled workflows only run from the default branch. Manus runtime pieces (OAuth, Heartbeat, cloud-computer sync, `sync:github`, Manus CDN assets) are removed; brand/OG/partner assets live under `client/public/`. Keep `free` separate from `main` for validation; do not add Railway or Vercel deployment controls.
- **AEO/SEO surface**: `client/public/robots.txt` explicitly allows the major AI crawlers (GPTBot, ClaudeBot, PerplexityBot, etc.); `client/public/llms.txt` is the AI-assistant index of key pages/definitions. Both `.txt` files (plus `sitemap*.xml`) are served via an explicit route list in `server/_core/index.ts` so the SPA catch-all can't intercept them — add new root SEO files to that `xmlFiles` array.

## SonarQube Cloud quality gate

- The repository is configured for SonarQube Cloud in `sonar-project.properties`. Keep its project key and organization aligned with the SonarQube Cloud project.
- GitHub Actions runs SonarQube Cloud analysis automatically on pushes and pull requests across branches when the repository secret `SONAR_TOKEN` is configured.
- For code changes, run the project's existing checks (`pnpm check`, `pnpm test`, and `pnpm build`) and inspect the SonarQube Cloud findings before proposing a pull request.
- When Agentic Analysis is enabled for this SonarQube Cloud project and the SonarQube MCP Server is connected with the `projects,analysis` toolsets, run `run_advanced_code_analysis` against each modified source file, review the findings, fix actionable issues, and re-run the analysis until the intended result is confirmed.
- Never commit SonarQube tokens or put them in MCP configuration files. Configure credentials through the agent's supported secret/environment mechanism. Do not claim Agentic Analysis ran unless the MCP tool actually returned its findings.
- SonarQube Cloud's branch context must have a completed CI analysis after Agentic Analysis is enabled before agentic verification is relied on.
