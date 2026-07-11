-- ================================================================
-- One-time backfill: recompute historical attempt scores under the
-- corrected semantics (a correct pre-reveal pick counts even if the
-- answer was later revealed). Old rows were scored with the buggy
-- "correct and not revealed" rule, which reported 0% for anyone who
-- used "Show Answer" to self-check. Source of truth is the immutable
-- per-answer `correct` flag in attempt_answers, so this is
-- deterministic and idempotent (re-running yields the same values).
-- ================================================================

update public.attempts a
set correct_count = sub.c,
    score_pct     = round(100.0 * sub.c / a.question_count)
from (
  select attempt_id, count(*) filter (where correct) as c
  from public.attempt_answers
  group by attempt_id
) sub
where sub.attempt_id = a.id
  and a.question_count > 0;
