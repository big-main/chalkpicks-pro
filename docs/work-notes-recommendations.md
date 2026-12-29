# Screenshot Findings — AI Model Recommendations and SEO Analysis

## Source images reviewed

- `/home/ubuntu/upload/IMG_8787.PNG`
- `/home/ubuntu/upload/IMG_8788.PNG`
- `/home/ubuntu/upload/IMG_8775.PNG` (read via crops 1–5)

## Remaining open items shown in IMG_8787 / IMG_8788

| Recommendation                                                                            | Stated impact                         |
| ----------------------------------------------------------------------------------------- | ------------------------------------- |
| Verify `sitemap.xml` is accessible and fix if broken                                      | SEO — Google cannot crawl without it  |
| Verify/fix bot pre-rendering for Googlebot (SPA blocker)                                  | SEO — biggest organic traffic blocker |
| Audit `robots.txt` for Googlebot access                                                   | SEO                                   |
| Harden Stripe webhooks (`subscription.updated`, `subscription.deleted`, `payment_failed`) | Revenue protection                    |
| Audit premium paywalls for leaks                                                          | Revenue protection                    |
| Wire quant sidecar into Backtesting page UI                                               | Feature completion                    |
| Update sitemap with all new pages and resubmit to GSC                                     | SEO                                   |
| Add new tool pages to nav dropdown                                                        | UX                                    |
| Push notification trigger for +EV picks                                                   | Engagement                            |
| n8n email drip sequence (Day 0/1/3/7)                                                     | Conversion                            |
| Databricks / Global Data Site API integrations                                            | Data enrichment                       |
| Seed Elo engine with real historical data                                                 | Feature quality                       |

## DeepSeek-style analysis from IMG_8775

### Observed diagnosis

1. The site is likely **not being indexed by Google**.
2. Main suspected cause: **client-side rendering (SPA/CSR)** means important visible page content is not present in raw HTML.
3. `sitemap.xml` appears inaccessible / erroring in the analysis.
4. Backlinks appear weak or minimal.
5. `robots.txt` was described as generally permissive, and canonical / robots meta looked broadly fine.
6. Blog pages also appeared to be client-rendered from the raw-source perspective.

### Core problems section captured from crop 5

- **Client-Side Rendering (CSR):** visible site content like member counts / win-rate stats not present in raw HTML.
- **Sitemap inaccessible:** critical discovery file cannot be fetched.
- **Missing backlinks:** low authority in a competitive niche.

### Action plan section captured from crop 5

1. **Fix indexing first (critical)**
   - Implement SSR / SSG, or
   - serve bot-friendly pre-rendered HTML to crawlers.
   - After implementation, request re-crawl in Google Search Console.
2. **Fix technical SEO foundations**
   - Generate and submit a valid sitemap listing homepage, blog posts, and tools.

## Immediate interpretation for project planning

Highest-value near-term buckets appear to be:

1. **Indexability / technical SEO** — sitemap, robots, and bot-rendering verification.
2. **Revenue protection** — webhook hardening and paywall leak audit.
3. **Conversion / engagement** — +EV notifications and n8n drip automation.
4. **Feature quality** — quant sidecar, Elo seeding, data enrichment.

## Suggested execution order to validate

1. Audit and fix indexability (`sitemap.xml`, `robots.txt`, prerender / bot HTML).
2. Audit paywall leakage and Stripe webhook coverage.
3. Add sitemap coverage for all new pages and resubmit.
4. Add +EV push notification trigger and n8n drip sequence.
5. Tackle data / model upgrades (quant sidecar, Elo seed, external data integrations).
