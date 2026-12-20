#!/usr/bin/env node
/**
 * Read-only audit of account login methods before removing Manus OAuth.
 *
 * Prints COUNTS ONLY. No emails, openIds, names, or hashes are printed.
 * Runs inside a READ ONLY transaction. Requires DATABASE_URL (MySQL/TiDB).
 *
 *   DATABASE_URL=... node scripts/audit-oauth-users.mjs
 */
import mysql from "mysql2/promise";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(2);
}

const conn = await mysql.createConnection(url);
try {
  await conn.query("SET SESSION TRANSACTION READ ONLY");
  await conn.beginTransaction();

  const q = async (label, sql) => {
    const [rows] = await conn.query(sql);
    const value = Number(rows[0]?.n ?? 0);
    console.log(`${label.padEnd(58)} ${value}`);
    return value;
  };

  console.log("== Login method counts (no PII) ==");
  const total = await q("total users", "SELECT COUNT(*) AS n FROM users");
  const withPassword = await q(
    "users with passwordHash (email/password can sign in)",
    "SELECT COUNT(*) AS n FROM users WHERE passwordHash IS NOT NULL AND passwordHash <> ''"
  );
  const noPassword = await q(
    "users WITHOUT passwordHash (cannot sign in by password)",
    "SELECT COUNT(*) AS n FROM users WHERE passwordHash IS NULL OR passwordHash = ''"
  );
  await q(
    "users with openId set (created via Manus OAuth)",
    "SELECT COUNT(*) AS n FROM users WHERE openId IS NOT NULL AND openId <> ''"
  );
  await q(
    "users whose loginMethod is not email/password",
    "SELECT COUNT(*) AS n FROM users WHERE loginMethod IS NOT NULL AND loginMethod <> 'email' AND loginMethod <> 'password'"
  );

  console.log("\n== Recovery risk: OAuth-only users ==");
  const oauthOnly = await q(
    "OAuth-only users (no password)",
    "SELECT COUNT(*) AS n FROM users WHERE (passwordHash IS NULL OR passwordHash = '') AND openId IS NOT NULL AND openId <> ''"
  );
  await q(
    "  of which have a Stripe customer",
    "SELECT COUNT(*) AS n FROM users WHERE (passwordHash IS NULL OR passwordHash = '') AND openId IS NOT NULL AND openId <> '' AND stripeCustomerId IS NOT NULL"
  );
  await q(
    "  of which have an active Stripe subscription id",
    "SELECT COUNT(*) AS n FROM users WHERE (passwordHash IS NULL OR passwordHash = '') AND openId IS NOT NULL AND openId <> '' AND stripeSubscriptionId IS NOT NULL"
  );
  await q(
    "  of which have a paid tier (not free)",
    "SELECT COUNT(*) AS n FROM users WHERE (passwordHash IS NULL OR passwordHash = '') AND openId IS NOT NULL AND openId <> '' AND subscriptionTier <> 'free'"
  );
  await q(
    "  of which have no email on file (cannot reset by email)",
    "SELECT COUNT(*) AS n FROM users WHERE (passwordHash IS NULL OR passwordHash = '') AND openId IS NOT NULL AND openId <> '' AND (email IS NULL OR email = '')"
  );
  await q(
    "  of which are admins",
    "SELECT COUNT(*) AS n FROM users WHERE (passwordHash IS NULL OR passwordHash = '') AND openId IS NOT NULL AND openId <> '' AND role = 'admin'"
  );

  console.log("\n== Summary ==");
  console.log(
    `checked ${total} users; ${withPassword} have a password, ${noPassword} do not, ${oauthOnly} are OAuth-only.`
  );
  await conn.commit();
} finally {
  await conn.end();
}
