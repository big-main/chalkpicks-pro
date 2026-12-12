# Live NBA odds and statistics polling policy

## Provider facts

The Odds API v4 `GET /v4/sports/{sport}/odds` endpoint returns live and upcoming events. Its quota cost is the number of requested markets multiplied by the number of regions. The response headers include `x-requests-remaining`, `x-requests-used`, and `x-requests-last`. Market-level `last_update` is the freshness timestamp; bookmaker-level `last_update` is deprecated. The provider states that live scores update approximately every 30 seconds and recommends spacing requests by several seconds after a 429 response.

Source: https://the-odds-api.com/liveapi/guides/v4/

## ChalkPicks policy

The server should poll a statistics provider separately from the odds provider. Statistics should drive meaningful-state-change detection; odds should be requested only for confirmed in-progress event IDs and targeted player markets. The browser must never receive provider credentials or poll sportsbooks directly.

The default coordinator gates are 60 seconds for live-stat freshness, 120 seconds for odds freshness, and a 30-second minimum poll interval per server process. Suspended, stale, non-live, or unconfirmed markets are excluded before any EV calculation. A shared in-flight request and cached result prevent one request per user.

A consensus-excluding-target price is a WATCH signal, not an independent model PLAY. PLAY requires a fresh executable quote, confirmed active player, independent probability model, and the configured EV and depth gates.

## Quota example

Seven player markets in one region cost seven quota units per odds request. Polling that request every 30 seconds would cost approximately 840 quota units per hour, before retries. Prefer a staged flow: discover live events, select tracked players and markets, fetch only targeted props, and back off after 429 responses. Never retry a quota-exhausted source in a loop or launch a broad replacement sweep.
