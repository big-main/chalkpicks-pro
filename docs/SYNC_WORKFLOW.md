# ChalkPicks Pro — One Canonical Release Path

## Current production choice

ChalkPicks Pro uses the Manus-managed application server as its canonical production host. The `.pro` domain is the active public domain; `.live` is historical and must not be used in active URLs, metadata, checkout links, or operational instructions.

```text
Manus workspace → tests + production build → commit
                                      ↓
                             Manus origin/main
                                      ↓
                          GitHub main parity check
                                      ↓
                    explicit Manus publication approval
```

Publication is intentionally not automatic. A checkpoint or GitHub push does not, by itself, publish the current revision.

## Application-server contract

The site is not a static-only application. The Express server serves the Vite frontend and also provides tRPC APIs, authentication, Stripe webhooks, database access, WebSockets, schedulers, and server-side integrations. These capabilities run together in the Node application server; a separate static deployment is unnecessary.

The root `Dockerfile` is the reproducible container contract. It uses Node 22, activates pnpm 10.34.5, installs from the frozen lockfile, builds the frontend and server bundle, and starts with `pnpm start`. The runtime receives its port through `PORT`; secrets are supplied by the hosting environment and never copied into the image.

The health contract is `GET /health`, which returns JSON with `status: ok`. The container must remain resident (`always_on`) because WebSockets and background services require a running process.

## Required checks before publication

1. Homepage, signup, login, picks, pricing, tools, and dashboard documents load directly.
2. `/health` returns JSON with `status: ok`, not an HTML 200.
3. Anonymous `/api/trpc/auth.me` returns the real tRPC contract; protected procedures reject anonymous visitors.
4. A database-backed public query returns real JSON. Verify freshness separately; never fabricate picks to hide upstream failures.
5. Authorized sessions preserve admin role and paid access. Do not create fake accounts or alter billing as a smoke test.
6. Missing assets return 404 rather than the SPA HTML fallback.
7. `www.chalkpicks.live` redirects to the apex while preserving path and query. Canonical tags and sitemap use `.pro`.
8. Local HEAD, fetched Manus main, and GitHub main match before publication approval.

## GitHub synchronization

Keep `/home/ubuntu/chalkpicks-pro` as the working source. After a verified change, fetch and integrate `origin/main`, commit normally, push the same commit to Manus `origin/main` and GitHub `github/main`, then verify both remotes resolve to the same SHA. Do not force-push divergent work or silently discard edits.

## Domain and credentials

The `.pro` domain is purchased through Manus, so DNS and SSL completion are managed from the Manus Domains panel. Do not ask for manual DNS records for a Manus-purchased domain. A `pending` domain status does not prove that HTTPS serving is complete; report it as pending until the dashboard and a real HTTPS health check both confirm readiness.

Keep database, JWT, payment, email, and provider secrets in environment settings, never Git, Dockerfiles, or logs. A review grant may expose only time-limited, redacted, read-only synthetic or sanitized data; it does not grant billing, wallet, trading, admin, or write access.
