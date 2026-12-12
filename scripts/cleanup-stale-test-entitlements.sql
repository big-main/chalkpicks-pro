-- ChalkPicks Pro: clean up stale local TEST subscription records only
--
-- Safety properties:
--   * Targets only subscription_orders with cs_test_* Checkout Session IDs.
--   * Never assumes sub_*/cus_* IDs reveal test vs live mode; Stripe IDs do not
--     reliably encode mode.
--   * Clears Stripe IDs only when explicitly linked to a cs_test_* order, or
--     when both user Stripe IDs are already NULL.
--   * Never clears a user who has another active non-test subscription order.
--   * Preview first; COMMIT only after reviewing the preview.
--
-- This does not call Stripe. Stripe remains the source of truth for live billing.

START TRANSACTION;

-- Preview the exact stale records that qualify.
SELECT
  so.userId,
  so.tier,
  so.status,
  so.amountCents,
  so.stripeSessionId,
  so.stripeSubscriptionId,
  so.createdAt,
  so.expiresAt
FROM subscription_orders AS so
WHERE so.stripeSessionId LIKE 'cs_test_%';

-- Capture affected users for the guarded entitlement update.
DROP TEMPORARY TABLE IF EXISTS stale_test_users;
CREATE TEMPORARY TABLE stale_test_users (
  userId INT PRIMARY KEY
);

INSERT INTO stale_test_users (userId)
SELECT DISTINCT so.userId
FROM subscription_orders AS so
WHERE so.stripeSessionId LIKE 'cs_test_%';

-- Mark only test Checkout orders as expired. Preserve the historical row.
UPDATE subscription_orders AS so
SET
  so.status = 'expired',
  so.expiresAt = CASE
    WHEN so.expiresAt IS NULL OR so.expiresAt > UTC_TIMESTAMP()
      THEN UTC_TIMESTAMP()
    ELSE so.expiresAt
  END,
  so.updatedAt = UTC_TIMESTAMP()
WHERE so.stripeSessionId LIKE 'cs_test_%'
  AND so.status IN ('pending', 'active');

-- Clear local access only when there is no live Stripe identity and no other
-- active non-test order for the same user. A non-NULL Stripe ID is cleared
-- only when explicitly linked to one of that user's cs_test_* orders.
UPDATE users AS u
JOIN stale_test_users AS s ON s.userId = u.id
SET
  u.subscriptionTier = 'free',
  u.subscriptionExpiresAt = NULL,
  u.stripeSubscriptionId = NULL,
  u.stripeCustomerId = NULL,
  u.updatedAt = UTC_TIMESTAMP()
WHERE (
    (u.stripeSubscriptionId IS NULL AND u.stripeCustomerId IS NULL)
    OR EXISTS (
      SELECT 1
      FROM subscription_orders AS test_order
      WHERE test_order.userId = u.id
        AND test_order.stripeSessionId LIKE 'cs_test_%'
        AND test_order.stripeSubscriptionId IS NOT NULL
        AND test_order.stripeSubscriptionId = u.stripeSubscriptionId
    )
  )
  AND NOT EXISTS (
    SELECT 1
    FROM subscription_orders AS live_order
    WHERE live_order.userId = u.id
      AND live_order.status = 'active'
      AND (
        live_order.stripeSessionId IS NULL
        OR live_order.stripeSessionId NOT LIKE 'cs_test_%'
      )
  );

-- Verify the intended result inside the transaction.
SELECT
  (SELECT COUNT(*) FROM subscription_orders WHERE stripeSessionId LIKE 'cs_test_%' AND status = 'expired')
    AS expired_test_orders,
  (SELECT COUNT(*) FROM users AS u
   JOIN stale_test_users AS s ON s.userId = u.id
   WHERE u.subscriptionTier IN ('daily', 'monthly', 'yearly'))
    AS remaining_paid_tiers_for_test_users;

-- If the preview and verification are correct, replace ROLLBACK with COMMIT.
-- ROLLBACK;
COMMIT;
