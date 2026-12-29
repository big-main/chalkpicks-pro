# Render deployment for ChalkPicks

This is the hosting migration branch: **`free`**. Keep this work separate from
`main`. Do not merge `free` into `main` as part of deployment validation.

The app runs as **one Docker web service** on Render. The existing Express
server serves both the API and the built React frontend from the same origin,
preserving session-cookie behavior. The Render service is the complete app
host; Firebase Hosting is not in the request path after the final domain
cutover.

## Migration status in this branch

Manus-specific runtime code has been removed from the repository:

- Manus OAuth (`server/_core/oauth.ts`, `/api/oauth/*`) is deleted. Firebase
  Auth is the only hosted sign-in path (email/password and Google), with the
  legacy `auth.register`/`auth.login` procedures kept for existing password
  accounts.
- Manus Heartbeat (`server/_core/heartbeat.ts`, `heartbeatRouter`) and its
  `/api/heartbeat` surface are deleted. Scheduled handlers read the generic
  `x-scheduler-job` header instead of `x-manus-cron-task-uid`.
- Cloud-computer sync (`server/handlers/cloudSyncHandler.ts`,
  `/api/scheduled/cloud-sync`, `admin.cloudSyncStatus`, `admin.retryCloudSync`,
  and the Admin Panel card) is deleted. The worker in `cloud-computer/` is now
  an optional self-hosted component with no hardcoded host or IP.
- `scripts/sync-github-canonical.mjs` and the `sync:github` script are deleted.
- Brand, OG, hero, and partner images are local under `client/public/`
  (`brand/chalkpicks-logo.png|webp`, `og-image.png`, `og-default.png`,
  `hero-800.webp`, `partners/toolpilot-logo.jpg`). No runtime asset uses a
  Manus or CloudFront URL.
- `server/_core/storageProxy.ts` keeps legacy `/manus-storage/<key>` URLs
  working by signing the same key from R2 when `STORAGE_BACKEND=r2`.
- AI gateway variables are now `AI_API_URL` / `AI_API_KEY`; the legacy
  `BUILT_IN_FORGE_API_URL` / `BUILT_IN_FORGE_API_KEY` names are still read as
  aliases. Owner notification calls are skipped with a warning unless the
  legacy notification gateway is configured.
- `.github/workflows/scheduled-jobs.yml` defines the real cron schedule for
  `/api/scheduled/*` and `/api/internal/scheduler/tick` (see
  `docs/SYNC_WORKFLOW.md`).
- Root `render.yaml` lists the full environment set, sets `STORAGE_BACKEND=r2`,
  and drops the removed Manus OAuth variables (`VITE_APP_ID`,
  `VITE_OAUTH_PORTAL_URL`, `OAUTH_SERVER_URL`).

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

The Blueprint sets the known Firebase project values for `chalkpicks-pro`,
`STORAGE_BACKEND=r2`, and `SCHEDULER_MODE=external`. Keep both Firebase
authentication providers enabled: Google and email/password. Add the Render
`onrender.com` hostname to Firebase Authentication's authorized domains before
testing sign-in.

For storage, create the R2 bucket and API token, fill `R2_ACCOUNT_ID`,
`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET`, and copy existing
objects from the old Manus storage to the **same keys** in the bucket. Legacy
`/manus-storage/<key>` rows then resolve through R2.

Do not paste secrets into GitHub, this chat, or the Blueprint file. Enter them
directly in Render's Environment page.

## Scheduled jobs and GitHub Actions

Set the GitHub repository variable `APP_URL=https://chalkpicks.live` (or the
Render hostname during validation) and the repository secret
`SCHEDULER_SECRET` to the same value as Render's env. The workflow exits
successfully without calling the app when either is missing.

GitHub Actions runs `schedule` and `workflow_dispatch` only from the default
branch (`main`). On the `free` branch the workflow file is inert until it is
merged into the default branch, which is a production activation step after
validation and owner approval. Until then, keep scheduled jobs off or call the
endpoints from another external cron caller.

## Validation checklist

Before any production cutover, verify all of the following on the Render
`onrender.com` hostname:

- `/health` returns HTTP 200.
- Frontend assets load (local brand/OG/hero/partner files included) and
  client-side routes refresh correctly.
- `/api/oauth/start` returns 404.
- Google sign-in works.
- Email/password sign-in, verification, and account recovery work.
- Database reads and writes work against the existing database.
- Stripe test checkout completes and the test webhook is received.
- Existing uploads load through `/manus-storage/<key>` (R2 307 redirect) and
  new uploads work with `STORAGE_BACKEND=r2`.
- `/api/scheduled/quota-reset` and `/api/internal/scheduler/tick` reject
  requests without the shared secret.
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

1. Validate on the Render `onrender.com` hostname while the old site and DNS
   stay untouched.
2. Only after approval, upgrade the Render service to always-on compute.
3. Add `chalkpicks.live` as a custom domain in Render and follow its DNS/TLS
   instructions. Do not change DNS before approval.
4. Add `chalkpicks.live` to Firebase Authentication's authorized domains.
5. After domain cutover, update the Stripe webhook endpoint to
   `https://chalkpicks.live/api/stripe/webhook` and verify a Stripe test event.
6. Merge the migration into the default branch so `.github/workflows/scheduled-jobs.yml`
   schedules activate, then confirm one manual `workflow_dispatch` run passes.
7. Confirm account sign-in, database access, checkout, webhooks, uploads, and
   scheduled endpoints again through `https://chalkpicks.live` before
   considering Manus shutdown.

No database migration, schema change, DNS change, Stripe product/price change,
or Manus shutdown is part of this branch's validation deployment.
