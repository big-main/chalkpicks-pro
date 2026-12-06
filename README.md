<p align="center">
  <a href="https://chalkpicks.pro">
    <img src="https://chalkpicks.pro/favicon.ico" width="64" alt="ChalkPicks Logo" />
  </a>
</p>

<h1 align="center">ChalkPicks Pro</h1>

<p align="center">
  <strong>AI-Powered Sports Betting Analytics &amp; +EV Discovery Platform</strong>
</p>

<p align="center">
  <a href="https://chalkpicks.pro">Live Site</a> &bull;
  <a href="https://chalkpicks.pro/methodology">Methodology</a> &bull;
  <a href="https://chalkpicks.pro/pricing">Pricing</a> &bull;
  <a href="https://chalkpicks.pro/blog">Blog</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5.x-blue?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-19-61dafb?logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/tRPC-11-2596be?logo=trpc" alt="tRPC" />
  <img src="https://img.shields.io/badge/Stripe-Subscriptions-635bff?logo=stripe" alt="Stripe" />
  <img src="https://img.shields.io/badge/AI-Grok--4%20%7C%20Claude%20%7C%20Gemini-ff6600" alt="AI Models" />
  <img src="https://img.shields.io/badge/Tests-180%20passing-brightgreen" alt="Tests" />
</p>

---

## Overview

ChalkPicks is a sports betting analytics platform combining odds comparison, probability and expected-value tools, AI-assisted analysis, pick tracking, and performance reporting. Data freshness and feature availability depend on the configured providers and their current service status. Confidence and edge scores are model outputs, not guarantees of results.

**Live at:** [chalkpicks.pro](https://chalkpicks.pro)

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
│  ├── 15+ feature routers (picks, strategy, kalshi, clv, etc.)   │
│  ├── Stripe webhooks + subscription gating                      │
│  └── n8n webhook integration for automation                     │
├─────────────────────────────────────────────────────────────────┤
│  AI Engine                                                      │
│  ├── Provider adapters configured through environment          │
│  ├── Optional hosted and local model integrations               │
│  └── Model availability depends on valid provider credentials   │
├─────────────────────────────────────────────────────────────────┤
│  Data Sources                                                   │
│  ├── The Odds API — 10+ sportsbook lines (live)                 │
│  ├── ESPN — Scores, stats, injury reports                       │
│  ├── Kalshi — Prediction market contracts                       │
│  ├── Open-Meteo — Weather impact for outdoor games              │
│  └── OddsHarvester — OddsPortal historical scraping             │
├─────────────────────────────────────────────────────────────────┤
│  Infrastructure                                                 │
│  ├── TiDB Cloud (MySQL-compatible, serverless)                  │
│  ├── Vercel — production web and API deployment                 │
│  ├── TiDB Cloud — MySQL-compatible database                     │
│  ├── Railway — separate service/status integration              │
│  └── Optional cloud-computer / quant sidecar integrations       │
└─────────────────────────────────────────────────────────────────┘
```

---

## Features

### AI Picks Engine

- Multi-model ensemble (Grok-4, Claude, Gemini, Ollama) with confidence scoring
- Edge calculation against market consensus
- Weather impact modeling for outdoor sports (NFL, MLB)
- Automated daily generation across NFL, NBA, MLB, NHL
- Closing Line Value (CLV) tracking and post-game grading

### Professional Tools

| Tool                    | Description                                         |
| ----------------------- | --------------------------------------------------- |
| **+EV Finder**          | Identifies positive expected value across 10+ books |
| **Steam Move Detector** | Real-time sharp money flow alerts                   |
| **Arbitrage Finder**    | Guaranteed profit from line discrepancies           |
| **Strategy Builder**    | Grok-4 powered custom strategy analysis             |
| **Kalshi Markets**      | Prediction market tracking + implied odds           |
| **CLV Tracker**         | Closing line value on every bet                     |
| **Parlay Builder**      | Correlation-aware AI optimizer                      |
| **Kelly Calculator**    | Optimal bet sizing                                  |
| **Bankroll Tracker**    | P&L, ROI, CSV export                                |
| **Free Bet Converter**  | Maximize free bet value                             |
| **Middles Finder**      | Identify middling opportunities                     |

### Platform

- Stripe subscriptions (Basic $9.99/month, Pro $19.99/month, Elite $59.99/year)
- Tier-gated access with paywall enforcement
- Real-time WebSocket live scores and odds streaming
- PWA with offline support and push notifications
- Blog with AI-generated SEO content pipeline
- Programmatic SEO pages (sport-specific picks, daily archive)
- Bot pre-rendering for search engine crawlers (Googlebot, GPTBot, etc.)

---

## Tech Stack

| Layer    | Technology                                                |
| -------- | --------------------------------------------------------- |
| Frontend | React 19, TypeScript 5, Vite 6, Tailwind CSS 4, shadcn/ui |
| Backend  | Node.js 22, tRPC 11, Express 4, Drizzle ORM               |
| Database | TiDB Cloud (MySQL-compatible serverless)                  |
| Payments | Stripe (subscriptions, webhooks, promo codes)             |
| AI       | Grok-4 (xAI), Claude (Anthropic), Gemini (Google), Ollama |
| Auth     | Signed JWT session cookies + bcrypt                         |
| Storage  | S3-compatible object storage                              |
| CI/CD    | GitHub + Vercel deployments; ESLint + Vitest                 |
| Infra    | Vercel production + TiDB; optional Railway/worker services  |
| Data     | The Odds API, ESPN, Kalshi, Open-Meteo, OddsHarvester     |

---

## Subscription Plans

| Plan        | Price   | Billing   | Access                          |
| ----------- | ------- | --------- | ------------------------------- |
| Free        | $0      | —         | Limited picks, blurred analysis |
| Basic       | $9.99   | Per month | Essential premium picks and analysis |
| Pro         | $19.99  | Per month | Premium tools, backtesting and analytics |
| Elite       | $59.99  | Per year  | Elite features and advanced access |

---

## Development

```bash
# Install dependencies
pnpm install

# Start dev server (port 3000)
pnpm dev

# Type check (0 errors)
pnpm check

# Lint (ESLint 9 flat config, 0 errors)
pnpm lint

# Run tests (180 specs passing)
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
  routers/         ← 15+ tRPC feature routers
  services/        ← AI, odds, weather, closing-line services
  middleware/      ← Security headers, rate limiting, prerender
  scheduler.ts     ← Daily picks, results resolution, blog gen

drizzle/
  schema.ts        ← 20+ tables (picks, users, subscriptions, etc.)

shared/
  seo-routes.ts    ← 80+ route SEO metadata entries

scripts/           ← Sitemap gen, snapshots, IndexNow, seed
```

---

## Deployment

**Production:** Vercel project `chalkpicks-pro-free` (GitHub `main` deploys to production)

**Domains:**

- [chalkpicks.pro](https://chalkpicks.pro)
- [www.chalkpicks.pro](https://www.chalkpicks.pro)
- [bet.chalkpicks.pro](https://bet.chalkpicks.pro)

**Auxiliary services:** Railway integration and cloud-computer/quant sidecar are separate from the canonical Vercel web deployment. Verify their health before relying on them.

---

## Contributing

This is a private commercial project. For feature requests or bug reports, contact the maintainer.

---

## License

Proprietary. All rights reserved.

---

<p align="center"><em>21+ Only. Bet Responsibly.</em></p>
<p align="center">&copy; 2026 ChalkPicks. All rights reserved.</p>
