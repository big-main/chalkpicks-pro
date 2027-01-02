import {
  getAuth,
  sendEmailVerification,
  type User,
} from "firebase/auth";
import { firebaseApp } from "./firebase";

/** Firebase Auth instance; throws when the public Firebase config is missing. */
export function firebaseAuthClient() {
  if (!firebaseApp) throw new Error("Sign-in is not configured");
  return getAuth(firebaseApp);
}

export class SignInError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
  }
}

/**
 * Trade a verified Firebase ID token for the site session cookie.
 * Throws SignInError with code "password_required" when the email already has a
 * password account that must be linked by entering its password.
 */
export async function postFirebaseSession(
  user: User,
  existingPassword?: string
): Promise<void> {
  const idToken = await user.getIdToken();
  const res = await fetch("/api/auth/firebase", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken, existingPassword }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const code: string | undefined = body.error;
    if (code === "password_required") {
      throw new SignInError(
        "This email already has a ChalkPicks account. Enter its password to link it.",
        code
      );
    }
    if (code === "wrong_password") {
      throw new SignInError("That password doesn't match your existing account.", code);
    }
    throw new SignInError(
      code === "Email must be verified before signing in"
        ? "Verify your email first, then log in."
        : "Sign-in could not be completed. Please retry.",
      code
    );
  }
}

/**
 * Send verification links back to the ChalkPicks site rather than leaving
 * customers on a Firebase-hosted action page after confirming their address.
 */
export async function sendChalkPicksVerificationEmail(user: User): Promise<void> {
  // Use a stable, Firebase-authorized destination for preview deployments.
  // Set VITE_PUBLIC_APP_URL to https://chalkpicks.live once that custom domain
  // is connected and added to Firebase Authentication's authorized domains.
  const publicAppUrl =
    import.meta.env.VITE_PUBLIC_APP_URL?.trim() ||
    "https://chalkpicks-pro.web.app";
  await sendEmailVerification(user, {
    url: new URL("/login", publicAppUrl).toString(),
    handleCodeInApp: false,
  });
}

/** Firebase error codes that mean the email or password was wrong. */
export function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found" ||
    code === "auth/invalid-email"
  ) {
    return "Invalid email or password";
  }
  if (code === "auth/email-already-in-use") {
    return "An account with this email already exists. Log in instead.";
  }
  if (code === "auth/weak-password") {
    return "Password must be at least 8 characters";
  }
  if (code === "auth/popup-closed-by-user") return "";
  if (code === "auth/unauthorized-domain") {
    return "Google sign-in is blocked because this website domain is not authorized in Firebase Authentication.";
  }
  if (code === "auth/operation-not-allowed") {
    return "Google sign-in is not enabled for this Firebase project.";
  }
  if (code === "auth/invalid-api-key") {
    return "Firebase sign-in configuration is missing or invalid. Please contact support.";
  }
  return (err as Error)?.message || "Something went wrong. Please try again.";
}
