const FEATURES = [
  {
    title: "Real PMP Format",
    text: "180 questions, exam-style pacing, and the same knowledge areas you'll face on test day.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 13l5 5L19 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  },
  {
    title: "Fresh Mix Every Run",
    text: "Every test draws a new random spread across all process groups and knowledge areas.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 2l2.1 5.4L20 9l-5 3.6L16.5 19 12 15.6 7.5 19 9 12.6 4 9l5.9-1.6L12 2z" fill="currentColor" />
      </svg>
    )
  },
  {
    title: "Timed Like the Real Exam",
    text: "1:30 per question with automatic advance — build the pacing instinct you need.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
        <path d="M12 7v5l3.5 2.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  },
  {
    title: "Answers on Demand",
    text: "Reveal the correct answer and a clear explanation on any question, any time.",
    icon: (
      <svg width="22" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="2.6" fill="currentColor" />
      </svg>
    )
  }
];

// Bar widths are proportional to session length (max ≈ 230 min).
const MODES = [
  { size: 30, name: "Quick Practice", count: "30 Q", dur: "45m", w: "26%", cls: "b1" },
  { size: 60, name: "Half Exam", count: "60 Q", dur: "90m", w: "44%", cls: "b2" },
  { size: 180, name: "Full Simulation", count: "180 Q · critical path", dur: "230m", w: "96%", cls: "b3" }
];

export default function Home({ navigate, startTest }) {
  return (
    <div className="view">
      <div className="container">
        <section className="hero">
          <span className="eyebrow">Exam Content Outline · timed practice</span>
          <h1>
            Put your PMP prep <span className="accent">on schedule</span>.
          </h1>
          <p className="sub">
            Practice against the real exam's pacing and knowledge areas — then see exactly
            which areas are running behind.
          </p>

          <div className="plan" aria-label="Choose a practice run">
            <div className="plan-head">
              <span>Choose your run</span>
              <span>Session length →</span>
            </div>
            {MODES.map((m) => (
              <button
                key={m.size}
                className="plan-row"
                onClick={() => navigate("setup")}
                aria-label={`${m.name}, ${m.count}, about ${m.dur}. Go to test setup.`}
              >
                <span className="lab">{m.name}</span>
                <span className="plan-track">
                  <span className={`plan-bar ${m.cls}`} style={{ "--w": m.w }}>
                    {m.count}
                  </span>
                </span>
                <span className="dur">{m.dur}</span>
              </button>
            ))}
            <div className="plan-milestones">
              <span><span className="dot">◆</span>&nbsp;<b>10</b> knowledge areas</span>
              <span><span className="dot">◆</span>&nbsp;<b>1:30</b> per question</span>
              <span><span className="dot">◆</span>&nbsp;instant explanations</span>
            </div>
          </div>

          <div className="cta-row" style={{ marginTop: 32 }}>
            <button className="btn large" onClick={() => startTest(10)}>
              Try 10 questions free
            </button>
            <button className="btn large secondary" onClick={() => navigate("setup")}>
              See all test modes
            </button>
          </div>
        </section>

        <section className="features">
          {FEATURES.map((f) => (
            <div className="feature-card" key={f.title}>
              <div className="icon">{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
