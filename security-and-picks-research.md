# ChalkPicks security and current-picks research snapshot

Generated: 2026-12-11T00:29:21Z
Repository: `big-main/chalkpicks-pro`, branch `main`

## Security and dependency evidence

- Local `pnpm audit --prod --json` after the targeted dependency update reported 0 info, 0 low, 0 moderate, 0 high, and 0 critical vulnerabilities across 781 production dependencies.
- GitHub REST Dependabot alert enumeration returned HTTP 403 `Resource not accessible by integration`; the connected token can identify the repository owner but does not have the `security_events`/public-repo permission required by GitHub’s documented endpoint. Source: https://docs.github.com/en/rest/dependabot/alerts (repository endpoint requires a classic PAT with `security_events`, or `public_repo` for public repositories).
- Tracked-file secret scan found no Stripe secret key, webhook signing secret, AWS access key, or private-key pattern. No secrets were added.
- `https://chalkpicks.live/` returned HTTP 200 on 2026-12-11 and exposed HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, Permissions-Policy, and Referrer-Policy. No `.pro` references were found in the tracked working tree.
- Targeted compatible updates were applied for axios, fast-uri, ws, Vite, esbuild, express-rate-limit, jose, mysql2, nodemailer, and sharp. The lockfile was regenerated and then installed successfully with `--frozen-lockfile` using registry access. There are known non-security peer warnings: tRPC client/react-query 11.18 vs server 11.8, Capacitor platform/core 8.6 vs 8.4, builder Vite plugin peer range, eslint plugin peer range.
- Full suite result: 57 files passed, 375 tests passed, 1 skipped when excluding live-provider validation files. The unfiltered suite has 9 external-provider failures: OpenAI 401, OpenRouter 401, Anthropic 401, two Discord webhook 404s, and four SharpAPI `tier_restricted` 403s. These failures are credential/provider-account state, not code regressions.

## Current slate and odds evidence

- System UTC time at collection: 2026-12-11T00:24:37Z.
- The Odds API `/sports` endpoint showed `x-requests-used: 500` and `x-requests-remaining: 0`; its docs explain that those response headers measure the quota and that odds calls are quota-costed by market and region. Source: https://the-odds-api.com/liveapi/guides/v4/
- ESPN scoreboard requests from this sandbox returned HTTP 403 for NBA, NFL, NHL, MLB, and soccer, so no ESPN schedule or availability claim was used.
- Independent schedule source: The Athletic/N.Y. Times NBA schedule for 2026-12-11 lists San Antonio Spurs at Boston Celtics at 8:00 PM ET. Source: https://www.nytimes.com/athletic/nba/schedule/2026-12-11/
- Independent schedule source: The Athletic/N.Y. Times NHL schedule for 2026-12-11 lists NY Islanders at Carolina Hurricanes (7:00 PM ET), NY Rangers at Detroit Red Wings (7:00 PM ET), Calgary Flames at Philadelphia Flyers (7:00 PM ET), and Los Angeles Kings at San Jose Sharks (10:00 PM ET). Source: https://www.nytimes.com/athletic/nhl/schedule/2026-12-11/
- Because no current executable odds or verified player availability were available from the configured providers, no wagerable pick, player prop, EV, or bankroll stake is asserted in this snapshot. This is an intentional fail-closed outcome.

## Implemented model

`shared/oddsMath.ts` now exports `projectFirstHalfScore`, a pure baseline interpretation of the supplied image:

- Team A projection = `(Team A first-half points scored average + Team B first-half points allowed average) / 2`.
- Team B projection = `(Team B first-half points scored average + Team A first-half points allowed average) / 2`.
- Optional explicit non-negative adjustments are accepted only when separately sourced; the function labels the method and does not imply guaranteed accuracy.
- `server/firstHalfScore.test.ts` covers baseline values, adjustments, and invalid inputs.
