# ChalkPicks Pro — One Canonical Release Path

## Current production choice

ChalkPicks Pro's source of truth is the GitHub repository
`big-main/chalkpicks-pro`. The canonical public domain is
**https://chalkpicks.live**. The retired `.pro` host and `www.chalkpicks.live`
permanently redirect (308) to the apex via `canonicalDomainRedirect` in
`server/_core/app.ts`. Do not use `.pro` in active URLs, metadata, checkout
links, or operational instructions.

The migration off Manus lives on the **`free`** branch. `main` stays the
default branch until the owner approves the merge; the commits on `main` keep
the hosting migration off it on purpose.

```text
local branch free → pnpm check / lint / test / build → commit
                                            ↓
                                GitHub big-main/chalkpicks-pro (free)
                                            ↓
                            pull request → review → merge
                                            ↓
                         Render deploy (manual; autoDeploy is off)
                                            ↓
                             smoke checks on /health + app routes
```

Rendering is intentionally not automatic: pushing to GitHub does not publish.
Trigger a manual Render deploy only after the required checks pass.

## Application-server contract

The site is not a static-only application. The Express server serves the Vite
frontend and also provides tRPC APIs, authentication, Stripe webhooks, database
access, WebSockets, scheduler endpoints, and server-side integrations. These
capabilities run together in one Node process; a separate static site is
unnecessary.

The root `Dockerfile` is the reproducible container contract. It uses Node 22,
activates pnpm 10.34.5, installs from the frozen lockfile, builds the frontend
and server bundle, and starts with `pnpm start`. The runtime receives its port
through `PORT`; secrets are supplied by the hosting environment and never
copied into the image.

The health contract is `GET /health`, which returns JSON with `status: ok`. The
Render web service must be always-on (Starter plan or higher) before public
traffic, because WebSockets and live requests need a resident process; the
Free plan sleeps after 15 minutes idle.

## Scheduled jobs

The Render Blueprint sets `ENABLE_BACKGROUND_JOBS=false` and
`SCHEDULER_MODE=external`. `.github/workflows/scheduled-jobs.yml` is the
external scheduler:

- every 5 min: `POST /api/scheduled/refresh-arbitrage` and
  `POST /api/scheduled/cache-warmup` (warmup skips 22:00–04:00 UTC);
- every 10 min: `POST /api/internal/scheduler/tick` with
  `x-scheduler-secret: $SCHEDULER_SECRET`;
- hourly: `twitter-pick-results`;
- daily (UTC): `sync-babylovegrow` 07:00, `blog-content` 11:00,
  `daily-social-post` 13:00, `telegram-pick` + social `morning` slot 15:00,
  `reddit-pick` 16:00, `welcome-drip` 17:00, social `afternoon` slot 20:00;
- social `evening` slot 01:00, `night` slot 04:00 (Twitter and Discord);
- `weekly-newsletter` Sunday 16:00; `quota-reset` 1st of the month 00:05.

The workflow needs repository variable `APP_URL` and repository secret
`SCHEDULER_SECRET` (same value as the Render env). If either is missing, the
run exits successfully without calling the app. `workflow_dispatch` accepts a
`job` path under `/api/scheduled` and an optional `slot`.

GitHub Actions runs `schedule` and `workflow_dispatch` only from the
**default branch**. Until the migration is merged into `main`, the cron
triggers do not fire; use another external cron caller for
`/api/scheduled/*` in the meantime.

## Required checks before publication

1. Homepage, signup, login, picks, pricing, tools, and dashboard documents load directly.
2. `/health` returns JSON with `status: ok`, not an HTML 200.
3. Anonymous `/api/trpc/auth.me` returns the real tRPC contract; protected procedures reject anonymous visitors.
4. A database-backed public query returns real JSON. Verify freshness separately; never fabricate picks to hide upstream failures.
5. Authorized sessions preserve admin role and paid access. Do not create fake accounts or alter billing as a smoke test.
6. Missing assets return 404 rather than the SPA HTML fallback.
7. `www.chalkpicks.live` and `chalkpicks.pro` redirect to the apex while preserving path and query. Canonical tags and sitemap use `https://chalkpicks.live`.
8. `/api/oauth/*` is gone (404). `/manus-storage/<key>` resolves from R2 when `STORAGE_BACKEND=r2`.
9. `/api/scheduled/*` and `/api/internal/scheduler/tick` reject requests without the shared secret.
10. CI (`pnpm check`, `pnpm test`, `pnpm build`) passes on the commit being deployed.

## Storage, auth, and AI gateway

- **Storage:** Cloudflare R2 (`STORAGE_BACKEND=r2`, `R2_ACCOUNT_ID`,
  `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`). Legacy object rows
  keep `/manus-storage/<key>` URLs; that route redirects to a signed R2 URL
  for the same key. Copy old objects into R2 with matching keys before relying
  on them.
- **Auth:** Firebase Auth email/password and Google, exchanged at
  `POST /api/auth/firebase` for the signed session cookie. Add the Render
  hostname and `chalkpicks.live` to Firebase Authentication authorized domains.
- **AI gateway:** `AI_API_URL` / `AI_API_KEY` (OpenAI-compatible). Legacy
  `BUILT_IN_FORGE_API_URL` / `BUILT_IN_FORGE_API_KEY` names are still read as
  aliases.

## Domain and credentials

The `.pro` host is retired; its permanent redirect is handled in app
middleware. DNS for `chalkpicks.live` is managed outside the app (Cloudflare);
TLS is issued by Render once the custom domain is verified there. A `pending`
domain status does not prove HTTPS serving is complete; report it as pending
until Render shows the domain as active and a real HTTPS health check passes.

Keep database, JWT, payment, email, and provider secrets in the Render
environment settings (or local `.env`), never Git, Dockerfiles, or logs. A
review grant may expose only time-limited, redacted, read-only synthetic or
sanitized data; it does not grant billing, wallet, trading, admin, or write
access.
