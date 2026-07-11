import { useState } from "react";
import { computeScore, breakdownByKnowledgeArea } from "../lib/score.js";
import { useAuth } from "../lib/auth.jsx";
import { saveAttempt, clearPendingAttempt } from "../lib/api.js";

// Signup gate shown to anonymous users instead of their results.
// Email path converts the anonymous user in place (same uid — the attempt
// already saved under it stays theirs); Google path stashes + redirects
// (App.jsx restores on return); "sign in" to an existing account re-inserts
// the attempt under that account's uid.
function ResultsGate({ records, mode, showToast, onUnlocked }) {
  const { signUpWithEmail, signInWithEmail, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState("signup"); // signup | signin
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (tab === "signup") {
        // Anonymous → permanent conversion: same uid, attempt already saved.
        await signUpWithEmail(email, password);
        clearPendingAttempt();
        showToast("Account created — check your inbox to confirm your email.");
      } else {
        // Different (existing) uid: the anonymous attempt is orphaned, so
        // save the same records again under the signed-in account.
        await signInWithEmail(email, password);
        try {
          await saveAttempt({ records, mode, startedAt: null });
        } catch {
          /* history save is best-effort; results still shown */
        }
        clearPendingAttempt();
        showToast("Signed in — results saved to your history.");
      }
      onUnlocked();
    } catch (err) {
      showToast(err.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    try {
      // Pending attempt is already stashed (App.finishTest). linkIdentity
      // keeps the same uid; if this Google account already belongs to a
      // user, Supabase returns an error on redirect and the gate reappears —
      // the "sign in" tab handles that account instead.
      await signInWithGoogle({ linking: tab === "signup" });
    } catch (err) {
      showToast(err.message || "Google sign-in failed. Try again.");
    }
  };

  return (
    <div className="gate">
      <div className="gate-icon" aria-hidden="true">🔒</div>
      <h3>{tab === "signup" ? "Your results are ready" : "Welcome back"}</h3>
      <p className="sub">
        {tab === "signup"
          ? "Create a free account to see your score, the knowledge-area breakdown, and every explanation."
          : "Sign in to see these results and save them to your history."}
      </p>
      <form onSubmit={submit} className="auth-form">
        <label className="auth-label" htmlFor="gate-email">Email</label>
        <input
          id="gate-email"
          className="auth-input"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label className="auth-label" htmlFor="gate-password">Password</label>
        <input
          id="gate-password"
          className="auth-input"
          type="password"
          autoComplete={tab === "signup" ? "new-password" : "current-password"}
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="btn large auth-submit" disabled={busy}>
          {tab === "signup" ? "Create free account & see results" : "Sign in & see results"}
        </button>
      </form>
      <div className="auth-divider"><span>or</span></div>
      <button className="btn secondary large auth-google" onClick={google}>
        Continue with Google
      </button>
      <p className="auth-switch">
        {tab === "signup" ? (
          <>Already have an account?{" "}
            <button className="linklike" onClick={() => setTab("signin")}>Sign in</button>
          </>
        ) : (
          <>New here?{" "}
            <button className="linklike" onClick={() => setTab("signup")}>Create an account</button>
          </>
        )}
      </p>
    </div>
  );
}

export default function Results({ records, navigate, showToast }) {
  const { enabled, user, isAnonymous } = useAuth();
  const [unlocked, setUnlocked] = useState(false);

  const { total, correct, pct, grade } = computeScore(records);
  const verdict =
    grade === "pass"
      ? "On track. PMI doesn't publish a passing score, but consistent scores above 70% are a good sign you're ready."
      : grade === "close"
        ? "Getting close — review your weakest knowledge areas below and try again."
        : "Keep studying. Focus on the knowledge areas below where you scored lowest.";

  const breakdown = breakdownByKnowledgeArea(records);
  // Gate: backend on + (no user or still anonymous) + not unlocked this render.
  const gated = enabled && !unlocked && (!user || isAnonymous);

  // A selection is always made before revealing (Test.jsx locks options on
  // reveal), so a picked answer scores normally; "Answer viewed" only marks
  // questions where the user revealed without ever picking.
  const tagFor = (r) => {
    if (r.correct) return <span className="tag ok">Correct</span>;
    if (r.selected !== null) return <span className="tag bad">Incorrect</span>;
    if (r.revealed) return <span className="tag seen">Answer viewed</span>;
    return <span className="tag skip">Skipped</span>;
  };

  if (gated) {
    return (
      <div className="view">
        <div className="container">
          <div className="card results">
            <h2>Test complete</h2>
            <p className="score-line">
              You answered all {total} questions — nice work staying on pace.
            </p>
            <ResultsGate
              records={records}
              mode={total}
              showToast={showToast}
              onUnlocked={() => setUnlocked(true)}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="view">
      <div className="container">
        <div className="card results">
          <h2>Your Results</h2>
          <p className="score-line">
            You answered {correct} of {total} questions correctly.
          </p>
          <div className={"score-big " + grade}>{pct}%</div>
          <p className="verdict">{verdict}</p>

          <div className="breakdown">
            <h3>Performance by Knowledge Area</h3>
            {breakdown.map((b) => (
              <div className="bd-row" key={b.knowledgeArea}>
                <span className="bd-name">{b.knowledgeArea}</span>
                <div className="bd-bar">
                  <div style={{ width: `${b.pct}%` }} />
                </div>
                <span className="bd-pct">
                  {b.correct}/{b.total} ({b.pct}%)
                </span>
              </div>
            ))}
          </div>

          <div className="breakdown">
            <h3>Question Review</h3>
            {records.map((r, i) => (
              <div className="review-item" key={i}>
                <div className="rq">
                  {tagFor(r)}
                  {i + 1}. {r.question.question}
                </div>
                <div className="ra">
                  Your answer: {r.selected !== null ? r.question.options[r.selected] : "—"}
                  <br />
                  Correct answer: {r.question.options[r.question.answer]}
                  {r.question.explanation && (
                    <>
                      <br />
                      <i>{r.question.explanation}</i>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="results-actions">
            <button className="btn" onClick={() => navigate("setup")}>
              Take Another Test
            </button>
            <button className="btn secondary" onClick={() => navigate("home")}>
              Back to Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
