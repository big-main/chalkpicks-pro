# First-Dollar Growth Sprint — 14-Day Execution Plan

**Prepared:** 2026-12-21  
**Repository:** `big-main/chalkpicks-pro`  
**Canonical domain in current application code:** `https://chalkpicks.live`  
**Budget ceiling:** $50 (do not spend until checkout and measurement pass the gates below)

## Objective

Get the first real, attributable paid customer—not vanity traffic. The operating sequence is:

1. Prove a stranger can discover the site, understand the offer, sign up, pay, and receive the promised access.
2. Instrument each step so acquisition and conversion failures are visible.
3. Run free, audience-matched distribution.
4. Spend the $50 only on a channel that has demonstrated qualified intent.

No traffic, revenue, or profitability outcome is guaranteed.

## Repository and fork triage

| Repository | Decision | Why |
|---|---|---|
| `big-main/PlacesToPostYourStartup` | Use as a research index only; do not import its whole list | It is a generic, older directory list with mixed relevance and stale entries. Hand-pick only active channels with sports-betting/analytics audience fit and free submissions. |
| `big-main/ui-ux-pro-max-skill` | Adopt as a design/review reference for future landing-page and conversion work; do not add it as a production dependency | It offers React/shadcn design-system and UX heuristics. It does not itself create demand or revenue. Keep the existing React/Vite stack. |
| Other newly visible forks | No integration by default | The accessible account repository inventory includes many unrelated security, systems, and reference projects. Do not add unrelated code, dependencies, or attack tooling to the production app. Review each candidate against a concrete product requirement before integration. |

## What the current code already provides

- GA4 is loaded from `client/index.html` and SPA page views are tracked by `client/src/hooks/usePageTracking.ts`.
- The current page-tracking hook emits `page_view`; a repository code search did not find implementations of the business conversion events listed in the existing growth plan.
- The app has Stripe subscription/checkout code and a test-mode runbook. That is not proof that the production payment-to-entitlement flow currently works.
- A reconciled growth plan and directory submission source of truth already exist. This sprint operationalizes them rather than creating another generic SEO checklist.
- PR #92 (“Install Vercel Speed Insights”) is open. Speed Insights is a performance signal, not a substitute for GA4 funnel events or payment verification. Do not merge it solely because it says “analytics”; review checks and deployment compatibility first.

## Gate 0 — Stop leakage before buying traffic

Complete these checks first, using a real browser and the live production environment:

- [ ] Confirm the canonical host with an actual HTTP redirect probe for apex, www, and the retired domain. The current canonical middleware and SEO tests point to `.live`, but another repository document describes `.pro` as active. Resolve this contradiction from the live DNS/redirect/hosting configuration before editing any canonical URLs or submitting listings.
- [ ] Confirm `/pricing` displays the same plan names, prices, billing intervals, and feature entitlements returned by the server and configured in Stripe. Remove any feature claims that are not actually available to a newly paid account.
- [ ] Complete a production-safe, low-value real payment only if the operator can immediately refund it, or complete the documented Stripe test-mode end-to-end flow in a production-equivalent environment. Verify webhook signature, successful payment, entitlement grant, customer portal/cancel path, and refund/failed-payment behavior.
- [ ] Verify the user lands on the correct success page and receives the paid features without manual admin intervention.
- [ ] Test signup, login, password/session persistence, mobile checkout, and checkout cancellation.
- [ ] Check the public Pick Ledger and performance pages. Do not advertise win rates, ROI, or streaks unless the underlying settled sample, odds, timestamps, void/push handling, and grading method are visible and correct.
- [ ] Remove absolute or guarantee-style copy such as “Beat the closing line every time.” Describe CLV as a measurement/process metric, not an outcome promise.

**Gate:** No paid promotion until all checkout, entitlement, and canonical-domain checks pass.

## Gate 1 — Make the funnel measurable

Keep GA4 as the source of truth for acquisition and funnel conversion. Add and QA these events without sending email addresses, names, payment details, or other direct identifiers:

| Event | Fire when | Useful parameters |
|---|---|---|
| `landing_view` | A public landing page is viewed | `page_type`, `source`, `campaign` |
| `tool_open` | A visitor opens a free tool | `tool_name` |
| `tool_complete` | A visitor completes a tool action | `tool_name` |
| `signup_started` | Signup flow begins | `entry_page` |
| `sign_up` | Account creation succeeds | `method`, `entry_page` |
| `onboarding_completed` | Onboarding finishes | `entry_page` |
| `view_item` | Pricing page is viewed | `plan_options` |
| `begin_checkout` | Server successfully creates a Stripe Checkout Session | `plan_id`, `billing_period`, `currency`, `value` |
| `purchase` | Verified Stripe webhook confirms successful payment | `transaction_id`, `plan_id`, `currency`, `value` |
| `cancel_subscription` | Cancellation is confirmed | `plan_id`, `reason` when voluntarily supplied |
| `discord_click` | Discord invite is clicked | `placement` |

Use GA4 recommended ecommerce event names where applicable. Deduplicate `purchase` using the Stripe Checkout Session/invoice identifier; fire it from the verified server webhook or a server-confirmed success path, not merely because a success URL loaded. Keep transaction IDs non-PII. Add UTM tags to every campaign link.

**Acceptance:** a test user can be followed from landing page → tool → signup → pricing → checkout → confirmed purchase in GA4 DebugView/realtime without duplicate purchases or PII.

## Gate 2 — Offer and conversion path

Keep the first offer simple:

- Lead with one clear promise: compare available market prices and understand potential value with transparent inputs—not “guaranteed picks.”
- Make one free utility the primary acquisition landing page (the free bet/odds calculator is a strong candidate already referenced in the site's public FAQ).
- Show the output before asking for signup. Ask for signup only to save, follow, or receive a digest.
- On pricing, explain exactly what a paid member gets, show the actual recurring interval and renewal price, and make cancellation terms easy to find.
- Remove or relabel any feature in the pricing comparison that is not enabled for the selected tier today.
- Add one sample analysis with timestamp, market, price source, implied probability, estimated probability (only when supported), edge (only when calculable), and a clear “example” label if it is not a live opportunity.
- Use one primary CTA per page. Avoid competing popups and repeated upgrade modals.

Do not discount again until the regular offer and checkout are proven. A discount cannot fix a broken or confusing product funnel.

## 14-day distribution plan (mostly free)

### Days 1–2: trust and checkout
Finish Gate 0. Fix only verified blockers. Confirm the live canonical domain, payment receipt, entitlement, and mobile flow.

### Days 3–4: measurement and landing page
Finish Gate 1. Set up GA4 conversion marking for `sign_up`, `begin_checkout`, and `purchase`. Add UTMs to links. Choose one free-tool landing page and make the next step obvious.

### Days 5–7: targeted launch
Submit accurate, free listings where sports/analytics audiences actually browse. Prioritize Product Hunt launch preparation, Indie Hackers/build-in-public, relevant sports analytics communities that permit product posts, and relevant software directories. Check each platform's current submission rules and audience before posting. No mass submission services, paid backlink packages, or generic link drops.

### Days 8–10: founder-led proof content
Publish one useful original analysis per day:
- a short screen-recorded walkthrough of one calculator or market comparison;
- an educational post explaining no-vig probability, CLV, line shopping, or bankroll sizing with a reproducible example;
- a daily slate recap only when live prices and event status are verified.

Each post should solve a real problem first, disclose ChalkPicks affiliation, and use one tagged link. Participate only where self-promotion is allowed. Do not fabricate picks, odds, results, or historical performance.

### Days 11–14: direct user feedback
Invite 10–15 relevant bettors/analytics users to try the free tool. Ask them to complete one task and observe where they get stuck. Offer help, not incentives for positive reviews. Record objections, activation, pricing views, and checkout starts. Fix the most common blocker before increasing reach.

## $50 deployment rules

**Initial spend: $0.** Keep the entire $50 unspent until Gate 0 and Gate 1 pass and there is evidence of qualified interest.

After the gates:
- **Up to $25:** one narrowly targeted sports analytics creator/community placement with a unique UTM/referral link. Pay only after verifying audience fit, placement terms, and that the creator can show real engagement; prefer a small fixed test or performance-based referral.
- **Up to $15:** a second placement only if the first produces qualified signups or checkout starts at a measurable cost.
- **$10 reserve:** hold for the best-performing channel or an unexpected checkout/measurement fix.

Do not spend on broad Meta/TikTok ads, generic Google Ads, paid SEO/backlinks, directory bundles, or another data subscription yet. The site needs proof of conversion before buying scale. If the first placement produces clicks but no activated users, stop and fix the message/product path rather than buying more clicks.

## Weekly scorecard

Report these numbers separately by source/UTM and landing page:

1. Qualified sessions
2. Free-tool opens and completions
3. Signup starts and completed signups
4. Activated users (completed one meaningful tool action)
5. Pricing views
6. Checkout starts
7. Verified paid conversions and gross revenue
8. Refunds/cancellations
9. Cost per activated user and cost per paid customer
10. 7-day and 30-day retention when cohorts mature

Diagnose the funnel:
- Traffic but no tool use → landing-page/message mismatch.
- Tool use but no signup → weak next step or no saved-value proposition.
- Signup but no pricing view → activation/onboarding issue.
- Pricing views but no checkout → offer, trust, pricing, or feature mismatch.
- Checkout starts but no purchases → payment friction, pricing surprise, or entitlement/payment issue.

## Decision rule

Do not call the campaign successful because of impressions, likes, or raw clicks. The first milestone is one verified paid customer who receives the product promised. The next is repeatable acquisition with positive contribution after payment fees, refunds, support, and variable data costs. Only then increase spend.

## Immediate owner checklist

- [ ] Resolve the `.live` vs `.pro` production-domain contradiction.
- [ ] Pass a complete payment and entitlement test.
- [ ] Confirm pricing/features against actual tier enforcement.
- [ ] Implement and QA the GA4 conversion events above.
- [ ] Improve one free-tool landing page and its upgrade path.
- [ ] Run the 14-day free distribution sprint.
- [ ] Keep the $50 untouched until qualified conversion evidence exists.
