import { useState } from "react";
import { useAuth } from "../lib/auth.jsx";

// Sign in / sign up as a state view. `intent` tells us where to send the
// user afterwards (e.g. "pricing" when they came from an upgrade CTA).
// Password recovery adds two more screens: "forgot" (request a reset link)
// and "reset" (set a new password), the latter forced on by the recovery
// session created when the user returns from the reset email.
export default function Auth({ navigate, intent = "home", showToast }) {
  const {
    enabled,
    recovery,
    signUpWithEmail,
    signInWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    updatePassword
  } = useAuth();
  const [mode, setMode] = useState("signin"); // signin | signup | forgot
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  // A live recovery session always wins over the local mode.
  const screen = recovery ? "reset" : mode;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (screen === "reset") {
        await updatePassword(password);
        showToast("Password updated — you're signed in.");
        setPassword("");
        navigate(intent);
      } else if (screen === "forgot") {
        await sendPasswordReset(email);
        showToast("If that email is registered, a reset link is on its way.");
        setMode("signin");
      } else if (mode === "signup") {
        const { converted } = await signUpWithEmail(email, password);
        showToast(
          converted
            ? "Account created — check your inbox to confirm your email."
            : "Account created — confirm your email, then sign in."
        );
        navigate(intent);
      } else {
        await signInWithEmail(email, password);
        showToast("Signed in.");
        navigate(intent);
      }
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

  const heading = {
    signin: "Sign in",
    signup: "Create your free account",
    forgot: "Reset your password",
    reset: "Set a new password"
  }[screen];

  const sub = {
    signin: "Welcome back — pick up where you left off.",
    signup: "Save your results and track your progress across devices.",
    forgot: "Enter your account email and we'll send you a reset link.",
    reset: "Choose a new password for your account."
  }[screen];

  return (
    <div className="view">
      <div className="container">
        <div className="card authcard">
          <h2>{heading}</h2>
          <p className="sub">{sub}</p>
          {!enabled && (
            <p className="sub">
              Backend not configured — running in offline practice mode.
            </p>
          )}
          <form onSubmit={submit} className="auth-form">
            {screen !== "reset" && (
              <>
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
              </>
            )}
            {screen !== "forgot" && (
              <>
                <label className="auth-label" htmlFor="auth-password">
                  {screen === "reset" ? "New password" : "Password"}
                </label>
                <input
                  id="auth-password"
                  className="auth-input"
                  type="password"
                  autoComplete={screen === "signin" ? "current-password" : "new-password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {screen === "signin" && (
                  <button
                    type="button"
                    className="linklike auth-forgot"
                    onClick={() => { setPassword(""); setMode("forgot"); }}
                  >
                    Forgot password?
                  </button>
                )}
              </>
            )}
            <button className="btn large auth-submit" disabled={busy || !enabled}>
              {screen === "signin" ? "Sign in"
                : screen === "signup" ? "Create account"
                : screen === "forgot" ? "Send reset link"
                : "Update password"}
            </button>
          </form>

          {(screen === "signin" || screen === "signup") && (
            <>
              <div className="auth-divider"><span>or</span></div>
              <button
                className="btn secondary large auth-google"
                onClick={google}
                disabled={!enabled}
              >
                Continue with Google
              </button>
            </>
          )}

          <p className="auth-switch">
            {screen === "signin" ? (
              <>New here?{" "}
                <button className="linklike" onClick={() => setMode("signup")}>
                  Create an account
                </button>
              </>
            ) : screen === "signup" ? (
              <>Already have an account?{" "}
                <button className="linklike" onClick={() => setMode("signin")}>
                  Sign in
                </button>
              </>
            ) : screen === "forgot" ? (
              <>Remembered it?{" "}
                <button className="linklike" onClick={() => setMode("signin")}>
                  Back to sign in
                </button>
              </>
            ) : null}
          </p>
        </div>
      </div>
    </div>
  );
}
