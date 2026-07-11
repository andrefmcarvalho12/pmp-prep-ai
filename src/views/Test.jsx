import { useEffect, useRef, useState } from "react";
import { SECONDS_PER_QUESTION } from "../lib/bank.js";
import { recordFor } from "../lib/score.js";

export default function Test({ questions, size, onFinish, showToast }) {
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [remaining, setRemaining] = useState(SECONDS_PER_QUESTION);

  // Refs mirror state so the interval callback never sees stale values.
  const stateRef = useRef({ selected: null, revealed: false, interacted: false });
  const recordsRef = useRef([]);
  const advanceRef = useRef(() => {});
  const remainingRef = useRef(SECONDS_PER_QUESTION);

  const q = questions[idx];
  const last = idx === questions.length - 1;

  const record = () => {
    const s = stateRef.current;
    const timeSpent = Math.min(
      SECONDS_PER_QUESTION,
      Math.max(0, SECONDS_PER_QUESTION - remainingRef.current)
    );
    recordsRef.current = [
      ...recordsRef.current,
      recordFor(q, s.selected, s.revealed, timeSpent)
    ];
  };

  const advance = (auto) => {
    record();
    if (auto) showToast("Time's up — moving to the next question.");
    if (idx + 1 >= questions.length) {
      onFinish(recordsRef.current);
    } else {
      stateRef.current = { selected: null, revealed: false, interacted: false };
      setSelected(null);
      setRevealed(false);
      setIdx(idx + 1);
      window.scrollTo({ top: 0 });
    }
  };
  advanceRef.current = advance;

  // Per-question countdown. Auto-advance only when the user hasn't interacted.
  useEffect(() => {
    setRemaining(SECONDS_PER_QUESTION);
    remainingRef.current = SECONDS_PER_QUESTION;
    const id = setInterval(() => {
      setRemaining((r) => {
        const next = r <= 1 ? 0 : r - 1;
        remainingRef.current = next;
        if (r <= 1) {
          clearInterval(id);
          if (!stateRef.current.interacted) {
            // schedule outside the state updater to keep it pure
            setTimeout(() => advanceRef.current(true), 0);
          }
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [idx]);

  const select = (i) => {
    if (revealed) return;
    stateRef.current.selected = i;
    stateRef.current.interacted = true;
    setSelected(i);
  };

  const reveal = () => {
    if (revealed) return;
    stateRef.current.revealed = true;
    stateRef.current.interacted = true;
    setRevealed(true);
  };

  const quit = () => {
    if (!window.confirm("End the test now and see results for the questions so far?")) return;
    const s = stateRef.current;
    if (s.interacted || s.selected !== null) record();
    onFinish(recordsRef.current);
  };

  const mm = Math.floor(Math.max(0, remaining) / 60);
  const ss = String(Math.max(0, remaining) % 60).padStart(2, "0");
  const modeLabel =
    size === 180 ? "Full Exam"
    : size === 60 ? "Half Exam"
    : size === 30 ? "Quick Practice"
    : "Free Practice";

  return (
    <div className="view">
      <div className="container">
        <div className="card">
          <div className="test-top">
            <span className="qcount">
              Question {idx + 1} of {questions.length}
            </span>
            <div className="progress">
              <div style={{ width: `${(idx / questions.length) * 100}%` }} />
            </div>
            <span className="mode-label">{modeLabel}</span>
            <span className={"timer" + (remaining <= 15 ? " warn" : "")}>
              {mm}:{ss}
            </span>
          </div>

          <div className="test-body">
            <h2>{q.question}</h2>
            <p className="qmeta">
              {q.knowledgeArea}
              {q.processGroup ? " · " + q.processGroup : ""}
            </p>

            <div role="radiogroup" aria-label="Answer options">
              {q.options.map((opt, i) => {
                let cls = "option";
                if (revealed) {
                  cls += " locked";
                  if (i === q.answer) cls += " correct";
                  else if (i === selected) cls += " incorrect";
                } else if (i === selected) {
                  cls += " selected";
                }
                return (
                  <button
                    key={i}
                    className={cls}
                    onClick={() => select(i)}
                    role="radio"
                    aria-checked={selected === i}
                  >
                    <span className="radio" />
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {revealed && (
              <div className={"explanation" + (selected === q.answer ? " correct" : " incorrect")}>
                <b>Correct answer: {q.options[q.answer]}</b>
                {q.explanation && (
                  <>
                    <br />
                    {q.explanation}
                  </>
                )}
              </div>
            )}

            <div className="test-actions">
              <button className="btn" onClick={reveal} disabled={revealed}>
                Show Answer
              </button>
            </div>
          </div>

          <div className="test-footer">
            <button className="btn ghost small" onClick={quit}>
              End test
            </button>
            <button className="next-btn" onClick={() => advance(false)}>
              {last ? "Finish" : "Next"} →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
