import {
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  type Auth,
  type UserCredential,
} from "firebase/auth";

const REDIRECT_FALLBACK_CODES = new Set([
  "auth/popup-blocked",
  "auth/operation-not-supported-in-this-environment",
  "auth/web-storage-unsupported",
]);

/**
 * Prefer the popup for desktop browsers, but fall back to a full-page redirect
 * when the browser blocks popups or cannot complete the popup flow.
 * Returns null when navigation to Google has started.
 */
export async function beginGoogleSignIn(
  auth: Auth
): Promise<UserCredential | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    return await signInWithPopup(auth, provider);
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (!code || !REDIRECT_FALLBACK_CODES.has(code)) throw error;
    await signInWithRedirect(auth, provider);
    return null;
  }
}

/** Complete a Google redirect after Firebase returns the browser to the app. */
export function completeGoogleRedirect(auth: Auth) {
  return getRedirectResult(auth);
}
