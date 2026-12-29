import { createHash } from "node:crypto";
import type { Express, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import bcrypt from "bcryptjs";
import { COOKIE_NAME, ONE_YEAR_MS } from "../../shared/const";
import * as db from "../db";
import { sdk } from "./sdk";
import { getSessionCookieOptions } from "./cookies";

/**
 * Firebase Auth sign-in for all customers.
 *
 * The browser signs in with Firebase (email/password or Google) and posts the
 * ID token here. The server verifies the token against Google's securetoken
 * keys, requires a verified email, finds or creates the matching user row,
 * and issues the same session cookie as every other login path.
 */

export const FIREBASE_SECURETOKEN_JWKS = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
);

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
function getJwks() {
  if (!jwks) jwks = createRemoteJWKSet(FIREBASE_SECURETOKEN_JWKS);
  return jwks;
}

export type FirebaseIdentity = {
  uid: string;
  email: string;
  name: string | null;
};

/** Pure check on verified claims. Returns the identity or a denial reason. */
export function checkFirebaseClaims(
  claims: JWTPayload & {
    email?: unknown;
    email_verified?: unknown;
    name?: unknown;
  },
  projectId: string
): { ok: true; identity: FirebaseIdentity } | { ok: false; reason: string } {
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) {
    return { ok: false, reason: "wrong issuer" };
  }
  if (claims.aud !== projectId) {
    return { ok: false, reason: "wrong audience" };
  }
  if (typeof claims.sub !== "string" || claims.sub.length === 0) {
    return { ok: false, reason: "missing subject" };
  }
  if (claims.email_verified !== true) {
    return { ok: false, reason: "email not verified" };
  }
  if (typeof claims.email !== "string" || claims.email.trim() === "") {
    return { ok: false, reason: "missing email" };
  }
  return {
    ok: true,
    identity: {
      uid: claims.sub,
      email: claims.email.trim().toLowerCase(),
      name:
        typeof claims.name === "string" && claims.name.trim()
          ? claims.name.trim()
          : null,
    },
  };
}

/** openId is varchar(64) and Firebase uids can be longer, so store a fixed-width digest. */
export function firebaseOpenId(uid: string): string {
  return "fb:" + createHash("sha256").update(uid).digest("hex").slice(0, 48);
}

type UserRow = {
  id: number;
  name: string | null;
  openId?: string | null;
  passwordHash?: string | null;
};

export class PasswordLinkError extends Error {
  constructor(public code: "password_required" | "wrong_password") {
    super(code);
  }
}

export type FirebaseUserStore<T extends UserRow> = {
  byOpenId: (openId: string) => Promise<T | undefined>;
  byEmail: (email: string) => Promise<T | undefined>;
  link: (userId: number, openId: string) => Promise<void>;
  create: (data: {
    openId: string;
    name: string;
    email: string;
    loginMethod: string;
  }) => Promise<T>;
};

/**
 * Find the user for a verified Firebase identity.
 *  1. Same Firebase uid: return that account.
 *  2. Existing email/password account with the same email: the customer must
 *     enter its current password once. On success the account is linked to the
 *     Firebase uid, so the password is not asked again.
 *  3. Existing account created another way (e.g. an older OAuth login): return it.
 *  4. No account: create one.
 */
export async function resolveFirebaseUser<T extends UserRow>(
  identity: FirebaseIdentity,
  store: FirebaseUserStore<T>,
  existingPassword?: string
): Promise<T> {
  const openId = firebaseOpenId(identity.uid);
  const byUid = await store.byOpenId(openId);
  if (byUid) return byUid;

  const byEmail = await store.byEmail(identity.email);
  if (byEmail) {
    if (byEmail.passwordHash && !byEmail.openId) {
      if (!existingPassword) throw new PasswordLinkError("password_required");
      const ok = await bcrypt.compare(existingPassword, byEmail.passwordHash);
      if (!ok) throw new PasswordLinkError("wrong_password");
      await store.link(byEmail.id, openId);
    }
    return byEmail;
  }

  return store.create({
    openId,
    name: identity.name || "Member",
    email: identity.email,
    loginMethod: "firebase",
  });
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

const userStore: FirebaseUserStore<any> = {
  byOpenId: db.getUserByOpenId,
  byEmail: db.getUserByEmail,
  link: db.linkFirebaseOpenId,
  create: db.createOAuthUser,
};

export function registerFirebaseAuthRoute(app: Express) {
  app.post("/api/auth/firebase", async (req: Request, res: Response) => {
    const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
    if (!projectId) {
      res.status(503).json({ error: "Sign-in is not configured" });
      return;
    }
    const idToken =
      typeof req.body?.idToken === "string" ? req.body.idToken : "";
    const existingPassword =
      typeof req.body?.existingPassword === "string" &&
      req.body.existingPassword
        ? req.body.existingPassword.slice(0, 1024)
        : undefined;
    if (!idToken) {
      res.status(400).json({ error: "idToken is required" });
      return;
    }

    let claims: JWTPayload;
    try {
      claims = await verifyFirebaseIdToken(idToken, projectId);
    } catch {
      res.status(401).json({ error: "Invalid sign-in token" });
      return;
    }

    const decision = checkFirebaseClaims(claims, projectId);
    if (!decision.ok) {
      res
        .status(403)
        .json({ error: "Email must be verified before signing in" });
      return;
    }

    try {
      const user = await resolveFirebaseUser(
        decision.identity,
        userStore,
        existingPassword
      );
      const session = await sdk.createSessionToken(
        user.id,
        user.name || "Member",
        { expiresInMs: ONE_YEAR_MS }
      );
      res.cookie(COOKIE_NAME, session, {
        ...getSessionCookieOptions(req),
        maxAge: ONE_YEAR_MS,
      });
      res.json({ ok: true });
    } catch (err) {
      if (err instanceof PasswordLinkError) {
        res
          .status(err.code === "password_required" ? 409 : 401)
          .json({ error: err.code });
        return;
      }
      res
        .status(500)
        .json({ error: "Sign-in could not be completed. Please retry." });
    }
  });
}
