# Render deployment for ChalkPicks

This replaces Cloud Run as the application host. It uses **one Docker web service**:
the existing Express server serves both the API and the built React frontend from
the same origin. This avoids the cross-origin cookie/session problems that would
come from splitting the Firebase static frontend and a separate Render API.

## Cost and rollout

1. Create the service from this repository's `render.yaml` using the Free plan.
   This is for deployment validation only, not the public production launch.
2. Verify the build, `/health`, Firebase email/password sign-in, Google sign-in,
   database reads/writes, Stripe test checkout, webhook delivery, and file access.
3. Before connecting `chalkpicks.live`, change the Render service from Free to
   Starter. Render currently lists Starter compute at **$7/month** for 512 MB RAM
   and 0.5 CPU. Paid web services do not spin down.
4. Add `chalkpicks.live` as a custom domain in Render and complete its DNS/TLS
   instructions. Keep the existing domain/DNS unchanged until the new service
   passes the smoke tests.
5. Add the Render service hostname and `chalkpicks.live` to Firebase
   Authentication's authorized domains. Keep both Google and email/password
   providers enabled.
6. Update the Stripe webhook endpoint to
   `https://chalkpicks.live/api/stripe/webhook` only after the domain cutover,
   and verify a test event returns the expected response.

Render's Hobby workspace has no monthly workspace fee. Paid compute is metered
by the second and Render invoices monthly in arrears; it is not a $30 prepaid
Cloud Run credit requirement. Render may perform a temporary card verification,
so check the billing terms before adding a payment method. Do not enable paid
compute or change DNS without the owner's approval.

Free web services sleep after 15 minutes without inbound traffic and can take
about a minute to wake. Render explicitly says Free instances are for testing,
hobby projects, and previews, not production. They also have ephemeral local
storage and may restart at any time. Use Starter before public traffic or paid
subscriptions are enabled.

## Environment configuration

Set the values marked `sync: false` in the Render dashboard. Use the existing
production MySQL/TiDB connection string; do not migrate to Postgres or change
the schema as part of this hosting move. Set the existing Stripe keys and price
IDs, and the existing OAuth/Forge credentials only if the application still
uses them. The Firebase project values in the Blueprint are the known
`chalkpicks-pro` project values; confirm the API key in Firebase before deploy.

The Blueprint deliberately disables in-process background jobs and live odds
streaming. The initial deployment is for the user-facing app/API and manual
publishing. Do not claim scheduled picks, digest emails, or continuous live
streaming are active. Add an external scheduler only after its cadence,
idempotency, and cost are verified.

## Data and cutover safeguards

- No database migration or schema change is included.
- Do not change `STORAGE_BACKEND` to R2 until existing uploads/objects have
  been copied and verified. Preserve the current storage configuration.
- Do not remove the old host or alter DNS until login, account recovery,
  database, checkout, webhook, and uploads pass on Render.
- Keep Google sign-in and email/password sign-in enabled.
- Do not run the Cloud Run deployment workflow for this hosting path.
