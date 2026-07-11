-- ================================================================
-- Scoring semantics fix: a selection can only be made BEFORE the
-- answer is revealed (the UI locks options on reveal), so a correct
-- pre-reveal pick counts even if the user then viewed the answer.
-- Matches src/lib/score.js — previously "correct and not revealed"
-- voided honest self-checking and produced 0% reports.
-- ================================================================

create or replace view public.v_question_difficulty as
select
  q.id,
  left(q.question, 80)                                        as question,
  q.knowledge_area,
  q.is_free,
  count(aa.id)                                                as times_answered,
  count(aa.id) filter (where aa.correct)                      as times_correct,
  round(
    100.0 * count(aa.id) filter (where aa.correct)
    / nullif(count(aa.id) filter (where aa.selected is not null), 0), 1
  )                                                           as pct_correct,
  count(aa.id) filter (where aa.revealed)                     as times_revealed,
  count(aa.id) filter (where aa.selected is null
                       and not aa.revealed)                   as times_skipped
from public.questions q
left join public.attempt_answers aa on aa.question_id = q.id
group by q.id;

create or replace view public.v_ka_performance as
select
  q.knowledge_area,
  count(aa.id)                                               as answers,
  round(
    100.0 * count(*) filter (where aa.correct)
    / nullif(count(*) filter (where aa.selected is not null), 0), 1
  )                                                          as pct_correct,
  count(distinct a.user_id)                                  as users
from public.attempt_answers aa
join public.questions q on q.id = aa.question_id
join public.attempts a  on a.id = aa.attempt_id
group by q.knowledge_area
order by q.knowledge_area;

-- Views were recreated: re-assert owner-only access.
revoke all on public.v_question_difficulty from anon, authenticated;
revoke all on public.v_ka_performance      from anon, authenticated;
