import type { Express, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { COOKIE_NAME, ONE_YEAR_MS } from "../../shared/const";
import * as db from "../db";
import { sdk } from "./sdk";
import { getSessionCookieOptions } from "./cookies";

/**
 * Admin-only Firebase Auth sign-in.
 *
 * Regular users keep the existing OAuth flow. This route only issues the
 * existing session cookie for an admin account, and only when all of these hold:
 *   - FIREBASE_PROJECT_ID and ADMIN_FIREBASE_EMAIL are configured (fail closed otherwise)
 *   - the Firebase ID token is signed by Google securetoken for that project and not expired
 *   - the token's email is verified and equals ADMIN_FIREBASE_EMAIL
 *   - a user row exists with that email and role === "admin"
 */

export const FIREBASE_SECURETOKEN_JWKS = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
);

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
function getJwks() {
  if (!jwks) jwks = createRemoteJWKSet(FIREBASE_SECURETOKEN_JWKS);
  return jwks;
}

export type AdminAuthConfig = {
  projectId: string | undefined;
  adminEmail: string | undefined;
};

export function readAdminAuthConfig(
  env: NodeJS.ProcessEnv = process.env
): AdminAuthConfig {
  return {
    projectId: env.FIREBASE_PROJECT_ID?.trim() || undefined,
    adminEmail: env.ADMIN_FIREBASE_EMAIL?.trim().toLowerCase() || undefined,
  };
}

/** Pure policy check on verified claims. Returns a reason string when denied. */
export function checkAdminClaims(
  claims: JWTPayload & { email?: unknown; email_verified?: unknown },
  config: AdminAuthConfig
): { ok: true; email: string } | { ok: false; reason: string } {
  if (!config.projectId || !config.adminEmail) {
    return { ok: false, reason: "admin sign-in is not configured" };
  }
  if (claims.iss !== `https://securetoken.google.com/${config.projectId}`) {
    return { ok: false, reason: "wrong issuer" };
  }
  if (claims.aud !== config.projectId) {
    return { ok: false, reason: "wrong audience" };
  }
  if (typeof claims.sub !== "string" || claims.sub.length === 0) {
    return { ok: false, reason: "missing subject" };
  }
  if (claims.email_verified !== true) {
    return { ok: false, reason: "email not verified" };
  }
  if (typeof claims.email !== "string") {
    return { ok: false, reason: "missing email" };
  }
  const email = claims.email.trim().toLowerCase();
  if (email !== config.adminEmail) {
    return { ok: false, reason: "not the admin identity" };
  }
  return { ok: true, email };
}

export async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string
): Promise<JWTPayload> {
  const { payload } = await jwtVerify(idToken, getJwks(), {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
    algorithms: ["RS256"],
  });
  return payload;
}

export function registerFirebaseAdminAuthRoute(app: Express) {
  app.post("/api/auth/firebase-admin", async (req: Request, res: Response) => {
    const config = readAdminAuthConfig();
    const idToken =
      typeof req.body?.idToken === "string" ? req.body.idToken : "";

    if (!config.projectId || !config.adminEmail) {
      res.status(503).json({ error: "Admin sign-in is not configured" });
      return;
    }
    if (!idToken) {
      res.status(400).json({ error: "idToken is required" });
      return;
    }

    let claims: JWTPayload;
    try {
      claims = await verifyFirebaseIdToken(idToken, config.projectId);
    } catch {
      res.status(401).json({ error: "Invalid sign-in token" });
      return;
    }

    const decision = checkAdminClaims(claims, config);
    if (!decision.ok) {
      res.status(403).json({ error: "Not authorized" });
      return;
    }

    const user = await db.getUserByEmail(decision.email);
    if (!user || user.role !== "admin") {
      res.status(403).json({ error: "Not authorized" });
      return;
    }

    const session = await sdk.createSessionToken(
      user.id,
      user.name || "Admin",
      { expiresInMs: ONE_YEAR_MS }
    );
    res.cookie(COOKIE_NAME, session, {
      ...getSessionCookieOptions(req),
      maxAge: ONE_YEAR_MS,
    });
    res.json({ ok: true });
  });
}
