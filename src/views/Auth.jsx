import { useState } from "react";
import { useAuth } from "../lib/auth.jsx";

// Sign in / sign up as a state view. `intent` tells us where to send the
// user afterwards (e.g. "pricing" when they came from an upgrade CTA).
export default function Auth({ navigate, intent = "home", showToast }) {
  const { enabled, signUpWithEmail, signInWithEmail, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState("signin"); // signin | signup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        const { converted } = await signUpWithEmail(email, password);
        showToast(
          converted
            ? "Account created — check your inbox to confirm your email."
            : "Account created — confirm your email, then sign in."
        );
      } else {
        await signInWithEmail(email, password);
        showToast("Signed in.");
      }
      navigate(intent);
    } catch (err) {
      showToast(err.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    try {
      await signInWithGoogle(); // full-page redirect on success
    } catch (err) {
      showToast(err.message || "Google sign-in failed. Try again.");
    }
  };

  return (
    <div className="view">
      <div className="container">
        <div className="card authcard">
          <h2>{mode === "signin" ? "Sign in" : "Create your free account"}</h2>
          <p className="sub">
            {mode === "signin"
              ? "Welcome back — pick up where you left off."
              : "Save your results and track your progress across devices."}
          </p>
          {!enabled && (
            <p className="sub">
              Backend not configured — running in offline practice mode.
            </p>
          )}
          <form onSubmit={submit} className="auth-form">
            <label className="auth-label" htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              className="auth-input"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <label className="auth-label" htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              className="auth-input"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button className="btn large auth-submit" disabled={busy || !enabled}>
              {mode === "signin" ? "Sign in" : "Create account"}
            </button>
          </form>
          <div className="auth-divider"><span>or</span></div>
          <button className="btn secondary large auth-google" onClick={google} disabled={!enabled}>
            Continue with Google
          </button>
          <p className="auth-switch">
            {mode === "signin" ? (
              <>New here?{" "}
                <button className="linklike" onClick={() => setMode("signup")}>
                  Create an account
                </button>
              </>
            ) : (
              <>Already have an account?{" "}
                <button className="linklike" onClick={() => setMode("signin")}>
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
