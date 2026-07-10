import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth.jsx";
import { supabase } from "../lib/supabase.js";
import { fetchHistory } from "../lib/api.js";

const MODE_NAMES = { 10: "Free Practice", 30: "Quick Practice", 60: "Half Exam", 180: "Full Exam" };

function subscriptionLine(sub, isPremium) {
  if (!sub || !isPremium) return "Free plan — the 10-question practice test.";
  const fmt = (d) => (d ? new Date(d).toLocaleDateString() : "—");
  if (sub.status === "trialing") return `Premium trial — free until ${fmt(sub.trial_end)}.`;
  if (sub.status === "active" && sub.cancel_at_period_end)
    return `Premium — ends ${fmt(sub.current_period_end)} (will not renew).`;
  if (sub.status === "active") return `Premium — renews ${fmt(sub.current_period_end)}.`;
  return `Subscription status: ${sub.status}.`;
}

export default function Account({ navigate, showToast }) {
  const { enabled, user, isAnonymous, isPremium, subscription, signOut } = useAuth();
  const [history, setHistory] = useState(null);
  const [portalBusy, setPortalBusy] = useState(false);
  const signedIn = !!user && !isAnonymous;

  useEffect(() => {
    if (!signedIn) return;
    fetchHistory()
      .then(setHistory)
      .catch((err) => showToast(err.message));
  }, [signedIn, showToast]);

  if (!enabled || !signedIn) {
    return (
      <div className="view">
        <div className="container">
          <div className="card setup">
            <h2>Account</h2>
            <p className="sub">
              {enabled
                ? "Sign in to see your subscription and results history."
                : "Backend not configured — running in offline practice mode."}
            </p>
            {enabled && (
              <button className="btn" onClick={() => navigate("auth")}>
                Sign in
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const openPortal = async () => {
    setPortalBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-portal-session", {
        body: {}
      });
      if (error) throw new Error("Could not open the billing portal. Try again.");
      window.location.assign(data.url);
    } catch (err) {
      showToast(err.message);
      setPortalBusy(false);
    }
  };

  return (
    <div className="view">
      <div className="container">
        <div className="card setup account">
          <h2>Account</h2>
          <p className="sub">{user.email}</p>

          <div className="account-sub">
            <p className="bank-info">{subscriptionLine(subscription, isPremium)}</p>
            <div className="import-row">
              {subscription ? (
                <button className="btn secondary small" onClick={openPortal} disabled={portalBusy}>
                  {portalBusy ? "Opening…" : "Manage billing"}
                </button>
              ) : (
                <button className="btn small" onClick={() => navigate("pricing")}>
                  Upgrade to Premium
                </button>
              )}
              <button
                className="btn secondary small"
                onClick={async () => {
                  await signOut();
                  navigate("home");
                }}
              >
                Sign out
              </button>
            </div>
          </div>

          <div className="breakdown history">
            <h3>Results history</h3>
            {history === null && <p className="bank-info">Loading…</p>}
            {history && history.length === 0 && (
              <p className="bank-info">No tests yet — your results will appear here.</p>
            )}
            {history && history.length > 0 && (
              <div className="history-scroll">
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Mode</th>
                      <th>Questions</th>
                      <th>Correct</th>
                      <th>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id}>
                        <td>{new Date(h.finished_at).toLocaleDateString()}</td>
                        <td>{MODE_NAMES[h.mode] ?? `${h.mode} questions`}</td>
                        <td>{h.question_count}</td>
                        <td>{h.correct_count}</td>
                        <td>{h.score_pct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
