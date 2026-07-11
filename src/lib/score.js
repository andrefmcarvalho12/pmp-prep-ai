// Pure scoring logic — kept free of React so it can be unit-tested directly.
//
// A selection can only be made BEFORE revealing the answer (Test.jsx locks
// the options on reveal), so `correct` always reflects a genuine unaided
// pick — revealing afterwards to self-check must not void the point.

export function computeScore(records) {
  const total = records.length;
  const correct = records.filter((r) => r.correct).length;
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const grade = pct >= 70 ? "pass" : pct >= 60 ? "close" : "fail";
  return { total, correct, pct, grade };
}

export function breakdownByKnowledgeArea(records) {
  const byKa = {};
  records.forEach((r) => {
    const ka = r.question.knowledgeArea || "General";
    byKa[ka] = byKa[ka] || { total: 0, correct: 0 };
    byKa[ka].total++;
    if (r.correct) byKa[ka].correct++;
  });
  return Object.keys(byKa)
    .sort()
    .map((ka) => ({
      knowledgeArea: ka,
      total: byKa[ka].total,
      correct: byKa[ka].correct,
      pct: Math.round((byKa[ka].correct / byKa[ka].total) * 100)
    }));
}

export function recordFor(question, selected, revealed, timeSpent = null) {
  return {
    question,
    selected,
    revealed,
    correct: selected !== null && selected === question.answer,
    timeSpent
  };
}
