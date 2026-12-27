# Render deployment for ChalkPicks

This is the hosting migration branch: **`free`**. Keep this work separate from
`main`. Do not merge `free` into `main` as part of deployment validation.

The app runs as **one Docker web service** on Render. The existing Express
server serves both the API and the built React frontend from the same origin,
preserving session-cookie behavior. The Render service is the complete app
host; Firebase Hosting is not in the request path after the final domain
cutover.

## Create the free validation service

1. In Render, choose **New → Blueprint**.
2. Connect the GitHub repository `big-main/chalkpicks-pro`.
3. Explicitly select branch **`free`** (not `main`).
4. Use the root `render.yaml` Blueprint file.
5. Review the planned resource: one Docker web service named `chalkpicks`,
   Oregon region, Free plan, health check at `/health`, and auto-deploy off.
6. Deploy the Blueprint. Do not add a paid database or create a second web
   service; the existing MySQL/TiDB database remains external.

Render's Blueprint flow reads the repository branch you select and creates
resources from its root `render.yaml`. Confirm the branch says `free` before
approving the plan.

## Environment configuration

Set every `sync: false` value in the Render service's Environment page.
Use the existing MySQL/TiDB `DATABASE_URL`; do not migrate the database or
change its schema as part of this hosting move. Supply the existing Stripe
test credentials and price IDs for validation, plus the Firebase web API key
and any provider keys the app actually uses.

The Blueprint sets the known Firebase project values for `chalkpicks-pro`.
Keep both Firebase authentication providers enabled: Google and
email/password. Add the Render `onrender.com` hostname to Firebase
Authentication's authorized domains before testing sign-in.

Do not paste secrets into GitHub, this chat, or the Blueprint file. Enter them
directly in Render's Environment page.

## Validation checklist

Before any production cutover, verify all of the following on the Render
`onrender.com` hostname:

- `/health` returns HTTP 200.
- Frontend assets load and client-side routes refresh correctly.
- Google sign-in works.
- Email/password sign-in, verification, and account recovery work.
- Database reads and writes work against the existing database.
- Stripe test checkout completes and the test webhook is received.
- Existing uploads can be read and new uploads work with the current storage
  backend.
- No production DNS or Stripe webhook endpoint has been changed.

Do not report a test as passed until it has actually been run against the
deployed service.

## Cost and production limits

The Render Free web service is for validation only. It sleeps after 15 minutes
without inbound traffic, can take about a minute to wake, and has ephemeral
local storage. It is not suitable for a public production launch or paid
subscriptions.

Render currently lists its smallest always-on web compute at **$7/month**
(0.5 CPU / 512 MB RAM). That is compute pricing only; external database,
storage, bandwidth, and any other add-ons may add costs. Do not upgrade to paid
compute without the owner's explicit approval.

## Cutover safeguards

1. Keep Manus and the current production site running until every validation
   check above passes.
2. Only after approval, upgrade the Render service to always-on compute.
3. Add `chalkpicks.live` as a custom domain in Render and follow its DNS/TLS
   instructions. Do not change DNS before approval.
4. Add `chalkpicks.live` to Firebase Authentication's authorized domains.
5. After domain cutover, update the Stripe webhook endpoint and verify a Stripe
   test event.
6. Confirm account sign-in, database access, checkout, webhooks, and uploads
   again through `https://chalkpicks.live` before considering Manus shutdown.

No database migration, schema change, storage migration, DNS change, Stripe
product/price change, or Manus shutdown is part of this branch's validation
deployment. Background jobs and continuous live odds streaming remain disabled
in the initial Render Blueprint; do not claim scheduled picks, digest emails,
or continuous live streaming are active.
