# Cloud Run backend deployment

Firebase Hosting remains the frontend. API, webhooks, storage and health routes
are reverse-proxied through Firebase Hosting to Cloud Run, keeping browser
sessions same-origin and avoiding third-party cookie restrictions.

## Target
- Google Cloud project: chalkpicks-pro
- Cloud Run service: chalkpicks-api, region us-west1
- Artifact Registry repository: chalkpicks
- Cloud Run min instances 0, max instances 3
- MySQL/TiDB remains the database engine (mysql2 + Drizzle MySQL). Do not
  connect this application to Supabase Postgres without a separately approved
  schema/driver/data migration.
- Cloud Scheduler calls the protected dispatcher every 10 minutes.
- External dispatcher enables only game-results and closing-line jobs.
  Daily-picks remains disabled until an independent deterministic pick model
  exists. Daily-digest remains disabled until per-recipient email idempotency
  prevents duplicate messages on retries.

## Required before running the manual workflow
1. Configure GitHub Workload Identity Federation for this repository.
2. Add GitHub Actions secrets GCP_WORKLOAD_IDENTITY_PROVIDER,
   GCP_SERVICE_ACCOUNT and VITE_FIREBASE_API_KEY.
3. Create Secret Manager secrets DATABASE_URL (current MySQL/TiDB URL),
   JWT_SECRET (32+ random characters), SCHEDULER_SECRET (high entropy),
   STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET.
4. Grant the deploy service account Cloud Build, Artifact Registry Writer,
   Cloud Run Admin, Cloud Scheduler Admin, Secret Manager access, Service
   Usage Admin and Firebase Hosting Admin.
5. Grant the Cloud Run runtime service account Secret Accessor on the required
   secrets. The database URL must point to a restorable production copy.
6. Keep verification links on https://chalkpicks-pro.web.app for the first
   backend rollout. Switch VITE_PUBLIC_APP_URL and the email action URL to
   https://chalkpicks.live only after its DNS cutover and Firebase Hosting
   custom-domain verification are complete.

Optional provider keys and Forge compatibility credentials are bound when
their Secret Manager entries exist. If Forge credentials are still used,
storage remains temporarily dependent on the legacy Manus proxy. Do not switch
to R2 until old objects are copied and verified.

## Safety
The workflow is manual-only. Its `publish_hosting` input defaults to false:
the API can be deployed and health-checked without changing customer traffic.
Set it to true only after the Cloud Run API, auth/account recovery, checkout,
webhook delivery, uploads and data-integrity smoke tests have passed. The
workflow does not run Drizzle migrations, alter DNS, delete Manus resources,
or change Stripe products/prices. Keep Manus and the current production
database available until the full cutover is verified.
