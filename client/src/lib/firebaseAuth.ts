import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  type User,
} from "firebase/auth";
import { firebaseApp } from "./firebase";

/** Firebase Auth instance; throws when the public Firebase config is missing. */
export function firebaseAuthClient() {
  if (!firebaseApp) throw new Error("Sign-in is not configured");
  return getAuth(firebaseApp);
}

/** Trade a verified Firebase ID token for the site session cookie. */
export async function postFirebaseSession(user: User): Promise<void> {
  const idToken = await user.getIdToken();
  const res = await fetch("/api/auth/firebase", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || "Sign-in could not be completed. Please retry.");
  }
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(
    firebaseAuthClient(),
    new GoogleAuthProvider()
  );
  return cred.user;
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
  return (err as Error)?.message || "Something went wrong. Please try again.";
}
