# Polymarket US read-only market scan

## API surface

The tRPC query is `polymarketUs.scanSportsMarkets` (Pro access).

Input:
- `windowHours`: 1–12, defaults to 12.
- `maxEvents`: 1–500, defaults to 200.

The server uses the official Polymarket US public gateway only:
- `GET https://gateway.polymarket.us/v1/events?active=true&closed=false&archived=false&limit=...&offset=...`
- `GET https://gateway.polymarket.us/v1/markets/{slug}/bbo`
- `GET https://gateway.polymarket.us/v1/markets/{slug}/book`

## Returned evidence

Each market quote includes:
- event classification (LIVE / UPCOMING), event score/period/elapsed fields when supplied by Polymarket US;
- contract slug, question, sports market type, and fee coefficient when present on the event market object;
- exchange state, best bid/ask, spread, bid/ask depth, and number of visible book levels;
- side-aware VWAP estimate for a 10-contract YES buy and NO buy;
- exchange book `transactTime`, quote age, and a strict 2-second quote-age flag;
- direct market BBO and order-book source URLs plus explicit exclusion reasons.

The quote timestamp is taken from the order-book response's `transactTime`. The last-trade timestamp is deliberately not treated as a quote timestamp.

## Current limitations (fail closed)

- Discovery is capped at 200 events by default (500 maximum) and 400 markets per scan to bound public-gateway load. The response reports when the market cap is reached.
- This is a quote adapter, not a full betting/prediction model. It does not estimate independent outcome probabilities or publish +EV picks.
- Fee coefficient is surfaced when available, but fee calculation is intentionally withheld until the applicable official fee formula and contract-specific treatment are implemented and tested.
- The adapter does not yet reconcile the Polymarket event state against independent league/score/roster feeds.
- Missing exchange timestamps, stale quotes, missing BBO, absent ask depth, and non-open market states are not executable-quote verified.

No authenticated trading API, wallet, order preview, order placement, or cancellation endpoint is used.
