// Data access: questions, attempts, history. RLS decides what the caller
// may read (anon/free → 10 free questions, premium → full bank), so there
// is no entitlement logic here — the database is the gate.

import { supabase } from "./supabase.js";
import { builtinQuestions } from "./bank.js";
import { computeScore } from "./score.js";

const PENDING_KEY = "pmpPendingAttempt";

const mapRow = (row) => ({
  id: row.id,
  question: row.question,
  options: row.options,
  answer: row.answer,
  explanation: row.explanation,
  knowledgeArea: row.knowledge_area,
  processGroup: row.process_group
});

// Offline dev fallback (no VITE_SUPABASE_* env): local bank with synthetic ids.
export async function fetchQuestions() {
  if (!supabase) {
    return builtinQuestions().map((q, i) => ({ ...q, id: `local-${i}` }));
  }
  const { data, error } = await supabase.from("questions").select("*");
  if (error) throw new Error("Could not load questions: " + error.message);
  return (data ?? []).map(mapRow);
}

// Persists an attempt + its per-question answers under the current uid
// (anonymous users included). Returns the attempt id, or null when running
// offline / signed out — callers treat persistence as best-effort.
export async function saveAttempt({ records, mode, startedAt }) {
  if (!supabase) return null;
  const { data: sess } = await supabase.auth.getSession();
  if (!sess.session) return null;

  const { total, correct, pct } = computeScore(records);
  const { data: attempt, error } = await supabase
    .from("attempts")
    .insert({
      mode,
      question_count: total,
      correct_count: correct,
      score_pct: pct,
      started_at: startedAt ? new Date(startedAt).toISOString() : null
    })
    .select("id")
    .single();
  if (error) throw new Error("Could not save attempt: " + error.message);

  const answers = records.map((r, i) => ({
    attempt_id: attempt.id,
    question_id: r.question.id,
    position: i,
    selected: r.selected,
    revealed: r.revealed,
    correct: r.correct,
    time_spent_seconds: r.timeSpent ?? null
  }));
  const { error: ansErr } = await supabase.from("attempt_answers").insert(answers);
  if (ansErr) throw new Error("Could not save answers: " + ansErr.message);
  return attempt.id;
}

export async function fetchHistory() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("attempts")
    .select("id, mode, question_count, correct_count, score_pct, finished_at")
    .order("finished_at", { ascending: false })
    .limit(50);
  if (error) throw new Error("Could not load history: " + error.message);
  return data ?? [];
}

// ---- pending attempt (survives the OAuth full-page redirect) ----
// Stored when an anonymous user finishes a free test; consumed on return.
// ownerUid lets the restore path detect "signed into a *different* existing
// account" (re-insert needed) vs "same user converted in place" (already saved).

export function stashPendingAttempt({ ownerUid, records, mode, startedAt }) {
  try {
    localStorage.setItem(
      PENDING_KEY,
      JSON.stringify({ ownerUid, records, mode, startedAt, at: Date.now() })
    );
  } catch {
    /* storage unavailable — OAuth restore won't work, email path unaffected */
  }
}

export function takePendingAttempt() {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Stale guard: a day-old pending attempt is abandoned, not restorable UX.
    if (!parsed.records || Date.now() - (parsed.at ?? 0) > 24 * 3600 * 1000) {
      localStorage.removeItem(PENDING_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingAttempt() {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
}
