import { useState } from "react";
import { useAuth } from "../lib/auth.jsx";
import { supabase } from "../lib/supabase.js";

const PLANS = [
  {
    id: "monthly",
    name: "Monthly",
    cadence: "per month",
    note: "Flexible, cancel anytime."
  },
  {
    id: "annual",
    name: "Annual",
    cadence: "per year",
    note: "Best value. Two months free compared to monthly.",
    highlight: true
  }
];

const PERKS = [
  "Full question bank, all knowledge areas",
  "All exam modes: 30, 60, and the full 180-question simulation",
  "Results history and progress tracking",
  "Explanations on every question",
  "5-day free trial. Cancel before it ends and pay nothing."
];

export default function Pricing({ navigate, goAuth, showToast }) {
  const { enabled, user, isAnonymous, isPremium } = useAuth();
  const [busy, setBusy] = useState(null); // plan id being processed
  const signedIn = !!user && !isAnonymous;

  const choose = async (planId) => {
    if (!enabled) {
      showToast("Backend not configured, running in offline practice mode.");
      return;
    }
    if (!signedIn) {
      // Checkout needs a permanent account (it becomes the Stripe customer).
      goAuth("pricing");
      return;
    }
    setBusy(planId);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout-session", {
        body: { plan: planId }
      });
      if (error) throw new Error("Could not start checkout. Try again.");
      window.location.assign(data.url);
    } catch (err) {
      showToast(err.message);
      setBusy(null);
    }
  };

  return (
    <div className="view">
      <div className="container">
        <div className="card setup">
          <h2>Go Premium</h2>
          <p className="sub">
            The free practice covers {""}
            one question per knowledge area. Premium opens the full bank and the real
            exam experience, starting with a 5-day free trial.
          </p>

          {isPremium ? (
            <div className="upgrade-row">
              <p className="bank-info">You're Premium. Everything is unlocked.</p>
              <button className="btn" onClick={() => navigate("setup")}>
                Start a test
              </button>
              <button className="btn secondary" onClick={() => navigate("account")}>
                Manage subscription
              </button>
            </div>
          ) : (
            <>
              <div className="modes pricing-cards">
                {PLANS.map((p) => (
                  <div
                    key={p.id}
                    className={"mode-card price-card" + (p.highlight ? " highlight" : "")}
                  >
                    {p.highlight && <div className="free-badge">Popular</div>}
                    <div className="name">{p.name}</div>
                    <div className="price-note">{p.cadence}</div>
                    <div className="desc">{p.note}</div>
                    <button
                      className="btn price-cta"
                      disabled={busy !== null}
                      onClick={() => choose(p.id)}
                    >
                      {busy === p.id ? "Opening checkout…" : "Start 5-day free trial"}
                    </button>
                  </div>
                ))}
              </div>
              <ul className="perks">
                {PERKS.map((perk) => (
                  <li key={perk}>{perk}</li>
                ))}
              </ul>
              <p className="bank-info">
                Card required to start the trial. Cancel anytime from your account, and
                canceling during the trial means you pay nothing.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
