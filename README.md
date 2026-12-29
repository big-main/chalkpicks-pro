<p align="center">
  <a href="https://chalkpicks.live">
    <img src="https://chalkpicks.live/favicon.ico" width="64" alt="ChalkPicks Logo" />
  </a>
</p>

<h1 align="center">ChalkPicks Pro</h1>

<p align="center">
  <strong>AI-Powered Sports Betting Analytics &amp; +EV Discovery Platform</strong>
</p>

<p align="center">
  <a href="https://chalkpicks.live">Live Site</a> &bull;
  <a href="https://chalkpicks.live/methodology">Methodology</a> &bull;
  <a href="https://chalkpicks.live/pricing">Pricing</a> &bull;
  <a href="https://chalkpicks.live/blog">Blog</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5.x-blue?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-19-61dafb?logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/tRPC-11-2596be?logo=trpc" alt="tRPC" />
  <img src="https://img.shields.io/badge/Stripe-Subscriptions-635bff?logo=stripe" alt="Stripe" />
  <img src="https://img.shields.io/badge/AI-Provider%20Routing-ff6600" alt="AI Models" />
  <img src="https://img.shields.io/badge/Tests-Vitest%20suite-brightgreen" alt="Tests" />
</p>

---

## Source of truth

See `docs/CHALKPICKS_MASTER_BLUEPRINT.md` for the reconciled engineering, SEO, compliance, and growth roadmap. Features marked Phase 2 are not to be marketed as generally available until verified in production.

## Overview

ChalkPicks is a sports analytics and research platform with AI-assisted analysis, supported odds feeds, expected-value tools, CLV tracking, and a pre-game Pick Ledger. Data coverage and freshness vary by sport, market, and provider.

**Live at:** [chalkpicks.live](https://chalkpicks.live)

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Client (React 19 + Vite + Tailwind 4)                          │
│  ├── Pages: Picks, EVFinder, Arbitrage, Strategy, Kalshi, etc.  │
│  ├── Real-time: WebSocket live scores + odds streaming          │
│  └── PWA: Offline caching, push notifications                   │
├─────────────────────────────────────────────────────────────────┤
│  API Layer (tRPC 11 + Express 4, single Docker web service)     │
│  ├── Feature routers (picks, strategy, kalshi, clv, etc.)      │
│  ├── Stripe webhooks + subscription gating                      │
│  ├── Firebase Auth session exchange + email/password legacy     │
│  └── Scheduler endpoints (/api/scheduled/*, /api/internal/*)    │
├─────────────────────────────────────────────────────────────────┤
│  AI Engine                                                      │
│  ├── invokeLLM provider abstraction — server-side routing       │
│  ├── Optional Ollama worker — drafts-only content workflow      │
│  └── Hosted gateway fallback (AI_API_URL / AI_API_KEY)          │
├─────────────────────────────────────────────────────────────────┤
│  Data Sources                                                   │
│  ├── The Odds API — sportsbook lines (live)                     │
│  ├── ESPN — Scores, stats, injury reports                       │
│  ├── Kalshi — Prediction market contracts                       │
│  ├── Open-Meteo — Weather impact for outdoor games              │
│  └── Permitted historical sources when configured               │
├─────────────────────────────────────────────────────────────────┤
│  Infrastructure                                                 │
│  ├── TiDB Cloud (MySQL-compatible, serverless)                  │
│  ├── Render — Docker web service (API + built client)           │
│  ├── Cloudflare R2 — object storage (STORAGE_BACKEND=r2)        │
│  ├── GitHub Actions — checks, build, scheduled jobs             │
│  └── Optional self-hosted worker host (Ollama + content worker) │
└─────────────────────────────────────────────────────────────────┘
```

---

## Features

### AI Picks Engine

- AI-assisted analysis through the existing server-side LLM provider abstraction
- Edge calculation against market consensus
- Weather impact modeling for outdoor sports (NFL, MLB)
- Automated daily generation across NFL, NBA, MLB, NHL
- CLV tracking when matching entry and closing prices are available

### Professional Tools

| Tool                    | Description                                                       |
| ----------------------- | ----------------------------------------------------------------- |
| **+EV Finder**          | Identifies positive expected value across available books         |
| **Steam Move Detector** | Real-time sharp money flow alerts                                 |
| **Arbitrage Finder**    | Potential profit opportunities from line discrepancies            |
| **Strategy Builder**    | Phase 2 planned: natural-language rules and validated backtesting |
| **Kalshi Markets**      | Prediction market tracking + implied odds                         |
| **CLV Tracker**         | Compare entry and closing prices when matching data is available  |
| **Parlay Builder**      | Correlation-aware AI optimizer                                    |
| **Kelly Calculator**    | Optimal bet sizing                                                |
| **Bankroll Tracker**    | P&L, ROI, CSV export                                              |
| **Free Bet Converter**  | Phase 2 planned calculator expansion                              |
| **Middles Finder**      | Phase 2 planned calculator expansion                              |

### Platform

- Stripe subscriptions (Basic $9.99/month / Pro $19.99/month / Elite $59.99/year)
- Tier-gated access with paywall enforcement
- Live scores and odds updates from supported data providers
- PWA with offline support and push notifications
- Blog with AI-generated SEO content pipeline
- Hand-curated SEO hubs and a database-backed published-article sitemap
- Bot pre-rendering for search engine crawlers (Googlebot, GPTBot, etc.)

---

## Tech Stack

| Layer    | Technology                                                           |
| -------- | -------------------------------------------------------------------- |
| Frontend | React 19, TypeScript 5, Vite, Tailwind CSS 4, shadcn/ui              |
| Backend  | Node.js 22, tRPC 11, Express 4, Drizzle ORM                          |
| Database | TiDB Cloud (MySQL-compatible serverless)                             |
| Payments | Stripe (subscriptions, webhooks, promo codes)                        |
| AI       | `invokeLLM` provider routing + optional Ollama worker                |
| Auth     | Firebase Auth (email/password + Google) + signed JWT session cookie  |
| Storage  | Cloudflare R2 (S3-compatible object storage)                         |
| CI/CD    | GitHub Actions (check, test, build, scheduled jobs) + ESLint + Husky |
| Infra    | Render Docker web service + optional self-hosted worker host         |
| Data     | The Odds API, ESPN, Kalshi, Open-Meteo, and permitted sources        |

---

## Subscription Plans

| Plan  | Price  | Billing   | Access                          |
| ----- | ------ | --------- | ------------------------------- |
| Free  | $0     | —         | Limited picks, blurred analysis |
| Basic | $9.99  | Per month | Essential picks and analytics   |
| Pro   | $19.99 | Per month | Premium picks and analytics     |
| Elite | $59.99 | Per year  | Pro features plus elite access  |

---

## Development

```bash
# Install dependencies
corepack pnpm install

# Start dev server (port 3000)
corepack pnpm dev

# Type check (0 errors)
corepack pnpm check

# Lint (ESLint flat config)
corepack pnpm lint

# Run tests
corepack pnpm test

# Build for production
corepack pnpm build
```

`pnpm` is pinned via `packageManager`; use pnpm only (not npm or yarn).

---

## Project Structure

```
client/
  public/          ← Static assets (brand logos, OG image, partner logos)
  src/
    pages/         ← 30+ feature pages
    components/    ← Reusable UI (NeonCard, Paywall, SEO, etc.)
    hooks/         ← Custom hooks (useAuth, useRouteSEO, etc.)
    lib/trpc.ts    ← tRPC client binding
    App.tsx        ← Routes & lazy loading

server/
  routers/         ← tRPC feature routers
  handlers/        ← Scheduler-invoked jobs (picks, social, email, blog)
  services/        ← AI, odds, weather, closing-line services
  middleware/      ← Security headers, rate limiting, prerender
  scheduler.ts     ← Daily picks, results resolution, blog gen

drizzle/
  schema.ts        ← Application tables (picks, users, subscriptions, ledger, etc.)

shared/
  seo-routes.ts    ← Shared route SEO metadata

scripts/           ← Sitemap gen, snapshots, IndexNow, seed
cloud-computer/    ← Optional self-hosted Ollama + content worker
render.yaml        ← Render Blueprint (Docker web service)
Dockerfile         ← Reproducible production container
```

---

## Deployment

The code runs as **one Docker web service on Render** (`render.yaml`). Express serves the built Vite client and the API from the same origin. The Blueprint has `autoDeploy: false`, so each release is a manual Render deploy after checks pass. See `docs/migration/RENDER_DEPLOYMENT.md` and `docs/SYNC_WORKFLOW.md`.

- **Source:** `big-main/chalkpicks-pro`; migration work lives on the `free` branch.
- **Storage:** Cloudflare R2 (`STORAGE_BACKEND=r2`). Legacy `/manus-storage/<key>` object URLs sign the object from R2 at the same key.
- **Auth:** Firebase Auth (`FIREBASE_PROJECT_ID`), exchanged for the signed session cookie at `POST /api/auth/firebase`.
- **Scheduled jobs:** GitHub Actions workflow `.github/workflows/scheduled-jobs.yml` posts to `/api/scheduled/*` and `/api/internal/scheduler/tick` with `SCHEDULER_SECRET`. It needs repository variable `APP_URL` and secret `SCHEDULER_SECRET`. GitHub runs scheduled workflows from the default branch only.
- **Background jobs on the web service:** `ENABLE_BACKGROUND_JOBS=false` keeps in-process timers off on the sleeping free plan; the external scheduler drives jobs instead.
- **AI gateway:** `AI_API_URL` / `AI_API_KEY` (OpenAI-compatible). Legacy `BUILT_IN_FORGE_API_URL` / `BUILT_IN_FORGE_API_KEY` names are still accepted.

**Canonical domain:** [chalkpicks.live](https://chalkpicks.live) (the retired `chalkpicks.pro` host and `www.chalkpicks.live` redirect to it).

Manus-specific runtime pieces (OAuth, Heartbeat, cloud-computer sync, Manus CDN assets) were removed; brand, OG, hero, and partner assets are served locally from `client/public/`.

---

## Contributing

This is a private commercial project. For feature requests or bug reports, contact the maintainer.

---

## License

Proprietary. All rights reserved.

---

<p align="center"><em>21+ Only. Bet Responsibly.</em></p>
<p align="center">&copy; 2026 ChalkPicks. All rights reserved.</p>
