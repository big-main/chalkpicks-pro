# ChalkPicks Pro Stripe Test-Mode Runbook

This runbook tests Checkout, subscriptions, webhook signatures, entitlement updates, renewals, and payment failures without charging a real card.

## Rules

- Use a Stripe sandbox or test mode only. Never use the live account, live price IDs, `sk_live_...`, or `whsec_...` from production.
- Use a separate test database or a clearly isolated test user. Do not let test webhook events mutate a production user.
- Keep `CHALKPICKS_STRIPE_TEST_SECRET_KEY` and `STRIPE_TEST_WEBHOOK_SECRET` in the server environment only. Never put them in GitHub, client code, screenshots, or chat.
- Use Stripe’s test card `4242 4242 4242 4242` only with test keys. Any expiry date in the future and any CVC/ZIP are accepted in test mode.
- Add run-specific metadata such as `test_run_id` to test customers, Checkout Sessions, subscriptions, and webhook fixtures where the API supports it.

## Recommended end-to-end test

1. In Stripe Dashboard, switch to the ChalkPicks Pro sandbox/test environment. Create or select test versions of the three recurring prices. Do not reuse live price IDs.
2. Configure a test webhook endpoint at the test deployment URL, or use the Stripe CLI for local development. Subscribe it to:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
3. Put the test webhook signing secret in `STRIPE_TEST_WEBHOOK_SECRET`. The handler must continue to reject unsigned or incorrectly signed events.
4. Point the test server at the test database and test Stripe secret. Verify the runtime key begins with `sk_test_` or is a sandbox-scoped test key; never log the key.
5. Sign in as a dedicated test user and start Checkout through the normal website pricing flow.
6. Complete Checkout with `4242 4242 4242 4242`.
7. Verify all of the following:
   - Checkout returns to the test success URL.
   - Stripe creates a test customer, subscription, invoice, and successful test payment.
   - The server receives and verifies `checkout.session.completed`.
   - The user receives the intended test tier and expiration.
   - One subscription order is recorded with the test Checkout Session ID.
   - Replaying the same event does not create a second order or double-grant credits.
8. Cancel the test subscription and confirm `customer.subscription.deleted` clears the test user entitlement.
9. Delete or cancel test resources after the assertions pass.

## Local Stripe CLI webhook test

Use this when testing routing, signature verification, and handler logic without maintaining a subscription:

```bash
stripe login
stripe listen --forward-to http://127.0.0.1:3000/api/stripe/webhook
```

Copy the signing secret printed by `stripe listen` into the local test environment as `STRIPE_TEST_WEBHOOK_SECRET`. Trigger a fixture in a separate terminal:

```bash
stripe trigger checkout.session.completed
stripe trigger invoice.paid
stripe trigger invoice.payment_failed
stripe trigger customer.subscription.deleted
```

CLI fixtures contain synthetic test data and may not correspond to a real subscription. Use the full Checkout flow above for end-to-end resource verification. Use the existing signed local handler test for deterministic entitlement and idempotency coverage.

## Test clocks for renewals and failures

For monthly or yearly billing lifecycle tests, create a Stripe test clock in the sandbox, attach the test customer and subscription, then advance the clock. Verify `invoice.paid`, renewal expiration updates, `invoice.payment_failed`, and cancellation behavior. Finish/delete the simulation after the test so it cannot continue generating events.

## Stale local test-data cleanup

The current database audit found two historical `cs_test_...` subscription orders, zero `cs_live_...` orders, and no locally marked test subscription IDs. Stripe `sub_...` and `cus_...` values do not reliably reveal whether they came from test or live mode, so the cleanup query treats a Stripe ID as test only when it is explicitly linked to a `cs_test_...` order:

- Preview the rows inside a transaction.
- Mark those test orders `expired` rather than deleting history.
- Clear local tier, expiration, Stripe subscription ID, and Stripe customer ID only for users with no live Stripe identity and no other active non-test order.
- Review the verification counts before committing.

Use [`scripts/cleanup-stale-test-entitlements.sql`](../scripts/cleanup-stale-test-entitlements.sql). It currently ends with `COMMIT`; replace it with `ROLLBACK` during a dry run or execute it in a transaction through the database console after reviewing the preview.

## Live reconciliation rule

Never infer a paid entitlement from `subscription_orders` alone. For each user with a Stripe subscription ID, retrieve the corresponding subscription from the same Stripe mode/account and use Stripe status plus current-period end as the source of truth. A production reconciliation job should:

1. Read live subscriptions from the Chalkpicks Pro live account.
2. Match by `users.stripeSubscriptionId` or `users.stripeCustomerId`.
3. Keep access only for an allowed live status and a current period end in the future.
4. Downgrade unmatched or ended users to `free` and expire their local active order.
5. Never overwrite live records from test-mode data.
6. Log only counts, statuses, and object-type identifiers—not emails, card data, client secrets, or API keys.

## Expected test result

A successful test-mode run may show test customers, test subscriptions, test invoices, and test payments in the Stripe sandbox. It must show **zero live charges, zero live subscriptions, and zero live payouts**.
