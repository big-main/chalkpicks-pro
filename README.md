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
│  API Layer (tRPC 11 + Express 4)                                │
│  ├── Feature routers (picks, strategy, kalshi, clv, etc.)      │
│  ├── Stripe webhooks + subscription gating                      │
│  └── n8n webhook integration for automation                     │
├─────────────────────────────────────────────────────────────────┤
│  AI Engine                                                      │
│  ├── invokeLLM provider abstraction — server-side routing       │
│  ├── Ollama cloud-computer worker — drafts-only workflow         │
│  └── Configured hosted-model fallback; no vendor hard-coding     │
├─────────────────────────────────────────────────────────────────┤
│  Data Sources                                                   │
│  ├── The Odds API — sportsbook lines (live)                 │
│  ├── ESPN — Scores, stats, injury reports                       │
│  ├── Kalshi — Prediction market contracts                       │
│  ├── Open-Meteo — Weather impact for outdoor games              │
│  └── Permitted historical sources when configured              │
├─────────────────────────────────────────────────────────────────┤
│  Infrastructure                                                 │
│  ├── TiDB Cloud (MySQL-compatible, serverless)                  │
│  ├── Manus always-on application server                         │
│  ├── Cloud Computer (GCE) — Ollama, Quant Sidecar, PM2          │
│  ├── S3 — File storage                                          │
│  └── GitHub Actions + Vercel preview builds                      │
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

| Layer    | Technology                                                      |
| -------- | --------------------------------------------------------------- |
| Frontend | React 19, TypeScript 5, Vite 8, Tailwind CSS 4, shadcn/ui       |
| Backend  | Node.js 22, tRPC 11, Express 4, Drizzle ORM                     |
| Database | TiDB Cloud (MySQL-compatible serverless)                        |
| Payments | Stripe (subscriptions, webhooks, promo codes)                   |
| AI       | Existing `invokeLLM` provider abstraction + Ollama worker       |
| Auth     | Firebase email/password and Google, plus bcrypt session cookies |
| Storage  | S3-compatible object storage, with optional Cloudflare R2       |
| CI/CD    | GitHub Actions + ESLint 10 + Husky                              |
| Infra    | Manus always-on server + GCE Cloud Computer (PM2, nginx)        |
| Data     | The Odds API, ESPN, Kalshi, Open-Meteo, and permitted sources   |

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
pnpm install

# Start dev server (port 3000)
pnpm dev

# Type check (0 errors)
pnpm check

# Lint (ESLint 10 flat config, 0 errors)
pnpm lint

# Run tests
pnpm test

# Build for production
pnpm build
```

---

## Project Structure

```
client/src/
  pages/           ← 30+ feature pages
  components/      ← Reusable UI (NeonCard, Paywall, SEO, etc.)
  hooks/           ← Custom hooks (useAuth, useRouteSEO, etc.)
  lib/trpc.ts      ← tRPC client binding
  App.tsx          ← Routes & lazy loading

server/
  routers/         ← tRPC feature routers
  services/        ← AI, odds, weather, closing-line services
  middleware/      ← Security headers, rate limiting, prerender
  scheduler.ts     ← Daily picks, results resolution, blog gen

drizzle/
  schema.ts        ← Application tables (picks, users, subscriptions, ledger, etc.)

shared/
  seo-routes.ts    ← Shared route SEO metadata

scripts/           ← Sitemap gen, snapshots, IndexNow, seed
docs/              ← Engineering docs; historical notes live in docs/archive/
```

---

## Deployment

**Production:** Manus always-on Node application server. The Express server serves the Vite frontend and dynamic APIs together. Publication is explicit; checkpoints and GitHub pushes do not auto-publish.

**Domains:**

- [chalkpicks.live](https://chalkpicks.live)
- [www.chalkpicks.live](https://www.chalkpicks.live)
- [bet.chalkpicks.live](https://bet.chalkpicks.live)

**Cloud Computer Mirror:** GCE VM with nginx, PM2, Ollama, Quant Sidecar

---

## Contributing

This is a private commercial project. For feature requests or bug reports, contact the maintainer.

---

## License

Proprietary. All rights reserved.

---

<p align="center"><em>21+ Only. Bet Responsibly.</em></p>
<p align="center">&copy; 2026 ChalkPicks. All rights reserved.</p>
