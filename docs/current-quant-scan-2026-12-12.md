# Current Quant Scan — 2026-12-12 UTC

**Retrieved:** 2026-12-12T01:09:57Z (bounded repository adapter scan)

## Decision

No player-prop PLAY is issued. The permitted adapter returned **zero wagerable player-prop rows** for the scanned events. The available game-market snapshot was already older than the configured `maxAgeSeconds = 120` by the time of evaluation, and the adapter reported the primary odds quota exhausted (`500/500`) while serving stale data. Under the quant rules, stale or unpriced markets are `PASS`, not a modeled pick.

## Provider/source basis

- Primary configured market adapters: SharpAPI, odds-api.io, and The Odds API cache, as wired in `server/services/dataService.ts`.
- The Odds API cache reported quota exhaustion and served stale data.
- Event market timestamps returned by the adapter were approximately `2026-12-12T01:09:38Z` to `2026-12-12T01:09:51Z`.
- Player-prop extraction returned an empty array for the bounded NBA/NHL/NCAAB/soccer event checks.

## Real events observed in the snapshot

The stale snapshot contained markets for, among others:

- NBA: Milwaukee Bucks at Memphis Grizzlies — 2026-12-12T22:00Z
- NBA: Charlotte Hornets at Washington Wizards — 2026-12-13T00:00Z
- NBA: Orlando Magic at Philadelphia 76ers — 2026-12-13T00:30Z
- NHL: LA Kings at SJ Sharks — 2026-12-12T03:00Z
- NHL: Montreal Canadiens at Columbus Blue Jackets — 2026-12-12T18:00Z
- NHL: New Jersey Devils at Boston Bruins — 2026-12-12T18:00Z
- NCAAB: Wichita State at Kansas State — 2026-12-12T01:30Z
- NCAAB: Lamar at Oregon State — 2026-12-12T02:30Z
- MLS: Charlotte FC at New England Revolution — 2026-12-12T23:30Z
- MLS: St Louis City SC at Vancouver Whitecaps — 2026-12-13T02:00Z

These are observations from a stale snapshot only, not current executable quotes.

## Triage

- **PLAY:** none — no current, wagerable, availability-gated player props were returned.
- **WATCH:** none — no current prop price remained available to upgrade after lineup/role confirmation.
- **PASS:** all observed markets — stale snapshot, exhausted quota, and/or missing prop markets. NHL markets also require confirmed starting goalies before any PLAY; MLB would require lineups, weather, and umpire confirmation.

This report intentionally does not infer player availability, lines, probabilities, EV, or stakes that were not returned by a permitted current feed.

Disclaimer: Informational and quantitative analytics only, not a sportsbook. Does not accept or place wagers. Must be 21+ (or legal age in your jurisdiction). Gamble responsibly — call 1-800-GAMBLER.
