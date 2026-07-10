import { useAuth } from "../lib/auth.jsx";
import { FREE_TEST_SIZE } from "../lib/bank.js";

const PREMIUM_MODES = [
  { size: 30, name: "Quick Practice", desc: "A focused warm-up round. About 45 minutes." },
  { size: 60, name: "Half Exam", desc: "Build stamina with a longer session. About 90 minutes." },
  { size: 180, name: "Full Exam Simulation", desc: "The real thing: 180 questions, exam-style pacing." }
];

export default function Setup({ startTest, navigate, goAuth }) {
  const { enabled, user, isAnonymous, isPremium } = useAuth();
  // Offline dev mode (no backend configured) behaves like premium: all modes.
  const premium = !enabled || isPremium;
  const signedIn = !!user && !isAnonymous;

  return (
    <div className="view">
      <div className="container">
        <div className="card setup">
          <h2>Start a Practice Test</h2>
          <p className="sub">
            Every question is timed at 1:30, just like your pace target on the real exam. If the
            timer runs out before you interact, the test moves on automatically.
          </p>

          {!premium && (
            <div
              className="mode-card free-mode"
              role="button"
              tabIndex={0}
              onClick={() => startTest(FREE_TEST_SIZE)}
              onKeyDown={(e) => e.key === "Enter" && startTest(FREE_TEST_SIZE)}
            >
              <div className="free-badge">Free</div>
              <div className="num">{FREE_TEST_SIZE}</div>
              <div className="name">Free Practice</div>
              <div className="desc">
                {FREE_TEST_SIZE} questions, one from each knowledge area. No account needed —
                start right now.
              </div>
            </div>
          )}

          <div className="modes">
            {PREMIUM_MODES.map((m) => (
              <div
                key={m.size}
                className={"mode-card" + (premium ? "" : " locked")}
                role="button"
                tabIndex={0}
                aria-disabled={!premium}
                onClick={() => (premium ? startTest(m.size) : navigate("pricing"))}
                onKeyDown={(e) =>
                  e.key === "Enter" && (premium ? startTest(m.size) : navigate("pricing"))
                }
              >
                {!premium && <div className="lock-badge" aria-hidden="true">Premium</div>}
                <div className="num">{m.size}</div>
                <div className="name">{m.name}</div>
                <div className="desc">{m.desc}</div>
              </div>
            ))}
          </div>

          {!premium && (
            <div className="upgrade-row">
              <p className="bank-info">
                Premium unlocks the full question bank, all three exam modes, and your results
                history. 7-day free trial.
              </p>
              <button className="btn" onClick={() => navigate("pricing")}>
                Upgrade to Premium
              </button>
              {!signedIn && (
                <button className="btn ghost" onClick={() => goAuth("setup")}>
                  Already subscribed? Sign in
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
