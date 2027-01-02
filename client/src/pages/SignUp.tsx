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
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  firebaseAuthClient,
  friendlyAuthError,
  postFirebaseSession,
  sendChalkPicksVerificationEmail,
} from "@/lib/firebaseAuth";
import { beginGoogleSignIn, completeGoogleRedirect } from "@/lib/googleSignIn";
import AuthPageShell from "@/components/AuthPageShell";
import { safeRedirectPath } from "@shared/utils";
import { Zap, Shield, TrendingUp } from "lucide-react";

const inputStyle = {
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(212,160,23,0.2)",
  color: "white",
};

const features = [
  { icon: TrendingUp, text: "AI picks with confidence scores" },
  { icon: Shield, text: "Real-time odds from tracked sportsbooks" },
  { icon: Zap, text: "Advanced tools: Kelly Criterion, +EV Finder" },
];

export default function SignUp() {
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const utils = trpc.useUtils();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  // Continue to wherever the user was headed (e.g. /pricing) after signing up,
  // instead of dumping everyone on the homepage and losing checkout intent.
  const redirectTo = safeRedirectPath(
    new URLSearchParams(window.location.search).get("redirect")
  );

  useEffect(() => {
    if (isAuthenticated) setLocation(redirectTo);
  }, [isAuthenticated, setLocation, redirectTo]);

  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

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

  useEffect(() => {
    let active = true;
    void completeGoogleRedirect(firebaseAuthClient())
      .then(async result => {
        if (!active || !result) return;
        await postFirebaseSession(result.user);
        await utils.auth.me.invalidate();
        setLocation(redirectTo);
      })
      .catch(err => {
        if (active) setError(friendlyAuthError(err));
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleSignUp = () =>
    void run(async () => {
      const credential = await beginGoogleSignIn(firebaseAuthClient());
      if (!credential) return;
      await postFirebaseSession(credential.user);
      await utils.auth.me.invalidate();
      setLocation(redirectTo);
    });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || !email || !password) {
      setError("All fields are required");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    void run(async () => {
      const auth = firebaseAuthClient();
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name.trim() });
      await sendChalkPicksVerificationEmail(cred.user);
      // Account exists but the site session starts only after the email is verified.
      await signOut(auth);
      setSentTo(email);
    });
  };

  return (
    <AuthPageShell
      rightLink={{ href: "/login", label: "Log In", variant: "outline" }}
    >
      <div className="text-center mb-8">
        <h1
          style={{
            fontWeight: 700,
            fontSize: "2.5rem",
            textTransform: "uppercase",
            color: "white",
            lineHeight: 1.2,
          }}
        >
          Join the{" "}
          <span
            style={{
              background: "linear-gradient(135deg, #f0b800 0%, #39ff14 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            Future
          </span>
        </h1>
        <p style={{ color: "#a8a8b0", fontSize: "1rem", marginTop: "1rem" }}>
          Get AI-powered sports betting picks with real-time odds and advanced
          analytics
        </p>
      </div>

      <div className="space-y-3 mb-8">
        {features.map((f, i) => (
          <div key={i} className="flex items-center gap-3">
            <f.icon className="w-5 h-5" style={{ color: "#f0b800" }} />
            <span style={{ color: "#e8e8f0" }}>{f.text}</span>
          </div>
        ))}
      </div>

      <Card
        style={{
          background: "rgba(20,20,30,0.8)",
          border: "1px solid rgba(212,160,23,0.2)",
          borderRadius: "8px",
          marginBottom: "2rem",
        }}
      >
        <CardHeader>
          <CardTitle style={{ color: "white", fontSize: "1.5rem" }}>
            Create Your Account
          </CardTitle>
          <CardDescription style={{ color: "#a8a8b0" }}>
            Sign up with Google or email — no credit card required
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sentTo ? (
            <div className="space-y-4">
              <p style={{ color: "#e8e8f0" }}>
                We sent a verification link to <strong>{sentTo}</strong>. Open
                it, then log in.
              </p>
              <Button asChild className="btn-premium w-full h-11">
                <Link href="/login">Go to log in</Link>
              </Button>
            </div>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                className="w-full h-11 mb-4"
                disabled={busy}
                onClick={handleGoogleSignUp}
              >
                Continue with Google
              </Button>
              <div className="flex items-center gap-3 mb-4 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                OR SIGN UP WITH EMAIL
                <span className="h-px flex-1 bg-border" />
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name" style={{ color: "#a8a8b0" }}>
                    Name
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Your name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    autoComplete="name"
                    style={inputStyle}
                  />
                </div>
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
                    placeholder="Min. 8 characters"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete="new-password"
                    style={inputStyle}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" style={{ color: "#a8a8b0" }}>
                    Confirm Password
                  </Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="Repeat your password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    style={inputStyle}
                  />
                </div>
                {error && (
                  <p style={{ color: "#ff4d4d", fontSize: "0.875rem" }}>
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  className="btn-premium w-full h-11 text-base"
                  size="lg"
                  disabled={busy}
                >
                  {busy ? "Creating account..." : "Create Account"}
                </Button>
                <p
                  style={{
                    color: "#666",
                    fontSize: "0.75rem",
                    textAlign: "center",
                  }}
                >
                  By signing up, you agree to our Terms of Service and Privacy
                  Policy
                </p>
              </form>
            </>
          )}
        </CardContent>
      </Card>

      <div className="text-center">
        <p style={{ color: "#a8a8b0" }}>
          Already have an account?{" "}
          <Link
            href="/login"
            style={{
              color: "#f0b800",
              fontWeight: 600,
              textDecoration: "none",
            }}
            className="hover:underline"
          >
            Log in here
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
