import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithEmailAndPassword,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import {
  friendlyAuthError,
  requireFirebaseAuth,
  postFirebaseSession,
  sendChalkPicksVerificationEmail,
  type SignInError,
} from "@/lib/firebaseAuth";
import AuthPageShell from "@/components/AuthPageShell";
import { safeRedirectPath } from "@shared/utils";
import { Lock } from "lucide-react";

const inputStyle = {
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(212,160,23,0.2)",
  color: "white",
};

function googleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}

export default function Login() {
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const utils = trpc.useUtils();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  // Continue to the page the user was headed to (e.g. /pricing) after logging in.
  const redirectTo = safeRedirectPath(
    new URLSearchParams(window.location.search).get("redirect")
  );

  useEffect(() => {
    if (isAuthenticated) setLocation(redirectTo);
  }, [isAuthenticated, setLocation, redirectTo]);

  const [busy, setBusy] = useState(false);
  // Set when the email belongs to an older password account that must be linked.
  const [linkPrompt, setLinkPrompt] = useState(false);

  // Firebase hands back a user; the server session is created from its ID token.
  const finishSignIn = async (user: User, existingPassword?: string) => {
    if (!user.emailVerified) {
      await sendChalkPicksVerificationEmail(user);
      await signOut(await requireFirebaseAuth());
      throw new Error(
        "Verify your email first. We sent you another verification link."
      );
    }
    try {
      await postFirebaseSession(user, existingPassword);
    } catch (err) {
      if ((err as SignInError).code === "password_required") {
        setLinkPrompt(true);
        throw new Error((err as Error).message);
      }
      throw err;
    }
    await utils.auth.me.invalidate();
    setLocation(redirectTo);
  };

  const run = async (fn: () => Promise<void>) => {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  // Redirect sign-in works more reliably than popups in iOS Safari and
  // browsers that block third-party/popup windows. Complete it after return.
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const auth = await requireFirebaseAuth().catch(() => null);
        if (!auth) return;
        const result = await getRedirectResult(auth);
        if (result && active) {
          setBusy(true);
          await finishSignIn(result.user);
        }
      } catch (err) {
        if (active) setError(friendlyAuthError(err));
      } finally {
        if (active) setBusy(false);
      }
    })();
    return () => {
      active = false;
    };
    // finishSignIn is intentionally captured for this one-time redirect result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleSignIn = () =>
    void run(async () => {
      await signInWithRedirect(await requireFirebaseAuth(), googleProvider());
    });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please enter your email and password");
      return;
    }
    void run(async () => {
      if (linkPrompt) {
        const current = (await requireFirebaseAuth()).currentUser;
        if (!current) throw new Error("Please sign in with Google again.");
        await finishSignIn(current, password);
        return;
      }
      const cred = await signInWithEmailAndPassword(
        await requireFirebaseAuth(),
        email,
        password
      );
      await finishSignIn(cred.user, password);
    });
  };

  return (
    <AuthPageShell rightLink={{ href: "/signup", label: "Sign Up" }}>
      <div className="text-center mb-8">
        <h1 className="font-display text-4xl text-foreground">
          Welcome <span className="text-gold-gradient">Back</span>
        </h1>
        <p className="text-muted-foreground mt-4">
          Access your picks, stats, and advanced betting tools
        </p>
      </div>

      <Card className="glass-card-static mb-8">
        <CardHeader>
          <CardTitle className="text-foreground text-xl font-condensed">
            Log In to Your Account
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            Log in with Google or your email and password
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="outline"
            className="w-full h-11 mb-4"
            disabled={busy}
            onClick={handleGoogleSignIn}
          >
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 mb-4 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            OR CONTINUE WITH EMAIL
            <span className="h-px flex-1 bg-border" />
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" style={{ color: "#a8a8b0" }}>
                Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
                style={inputStyle}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" style={{ color: "#a8a8b0" }}>
                Password
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
                style={inputStyle}
              />
            </div>
            {error && (
              <p
                role="alert"
                style={{ color: "#ff4d4d", fontSize: "0.875rem" }}
              >
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="btn-premium w-full h-11 text-base"
              size="lg"
              disabled={busy}
            >
              <Lock className="w-5 h-5 mr-2" />
              {busy ? "Logging in..." : linkPrompt ? "Link account" : "Log In"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="text-center">
        <p style={{ color: "#a8a8b0" }}>
          Don't have an account?{" "}
          <Link href="/signup">
            <a
              style={{
                color: "#f0b800",
                fontWeight: 600,
                textDecoration: "none",
              }}
              className="hover:underline"
            >
              Sign up here
            </a>
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
