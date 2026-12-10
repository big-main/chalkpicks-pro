# Pick Ledger + CLV Skill (applied)

## Status on `main`

| Item                                  | Status                             |
| ------------------------------------- | ---------------------------------- |
| `drizzle/0024_pick_ledger.sql`        | Ready — **run on prod DB**         |
| `server/_core/pick-ledger.ts`         | Hash + lock + grade                |
| `server/_core/clv-skill.ts`           | Skill rating math                  |
| Scheduler publish → ledger            | Wired                              |
| Settle → grade ledger                 | Wired                              |
| Closing-line job                      | Scheduled 9/21 UTC + after results |
| `clv.modelSkill` / `clv.verifyByHash` | Public tRPC                        |
| `/verify/:hash` page                  | Live route                         |

## Ops (required once)

```bash
mysql $DATABASE < drizzle/0024_pick_ledger.sql
```

Without this table, ledger lock fails and newly generated picks are deactivated rather than published without a verifiable record. Run the migration before enabling pick generation.

## Flow

1. Daily picks job inserts pick → `commitPickRowToLedger`; lock requires an exact future `games.gameTime`/event start, never a date-only approximation.
2. Results resolver sets W/L/P → `gradeLedgerEntry`
3. Closing-line job fills `closingLine` + `clvValue`
4. `clv.modelSkill` replays CLV series → skill rating
5. Public proof: `/verify/{contentHash}`.

The canonical payload includes the pre-game event start, market source, market snapshot retrieval timestamp, locked odds, confidence score, and expected-value edge score. Public performance is derived from settled ledger rows only. Flat-stake ROI excludes records without locked American odds; CLV is reported only when the same bookmaker provides a matching selection and point near event start. Missing closing quotes remain null—no synthetic zero-CLV fallback is written.

## Skill formula

```
skill = 1500 + Σ 16·tanh(clv%/4)
tiers: unranked (<20) | developing | solid (≥1520) | sharp (≥1600) | elite (≥1700)
```
