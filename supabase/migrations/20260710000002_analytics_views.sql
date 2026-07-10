-- ================================================================
-- PMP Prep AI — analytics views (owner-only, query via SQL editor)
-- Correctness semantics match src/lib/score.js:
-- a revealed answer never counts as correct.
-- ================================================================

-- Per-question difficulty: how often each question is answered correctly,
-- revealed, or skipped. Low pct_correct = hard question (or a bad one).
create view public.v_question_difficulty as
select
  q.id,
  left(q.question, 80)                                        as question,
  q.knowledge_area,
  q.is_free,
  count(aa.id)                                                as times_answered,
  count(aa.id) filter (where aa.correct and not aa.revealed)  as times_correct,
  round(
    100.0 * count(aa.id) filter (where aa.correct and not aa.revealed)
    / nullif(count(aa.id) filter (where not aa.revealed), 0), 1
  )                                                           as pct_correct,
  count(aa.id) filter (where aa.revealed)                     as times_revealed,
  count(aa.id) filter (where aa.selected is null
                       and not aa.revealed)                   as times_skipped
from public.questions q
left join public.attempt_answers aa on aa.question_id = q.id
group by q.id;

-- Knowledge-area performance across all users.
create view public.v_ka_performance as
select
  q.knowledge_area,
  count(aa.id)                                               as answers,
  round(
    100.0 * count(*) filter (where aa.correct and not aa.revealed)
    / nullif(count(*) filter (where not aa.revealed), 0), 1
  )                                                          as pct_correct,
  count(distinct a.user_id)                                  as users
from public.attempt_answers aa
join public.questions q on q.id = aa.question_id
join public.attempts a  on a.id = aa.attempt_id
group by q.knowledge_area
order by q.knowledge_area;

-- Funnel: anonymous visitor → signup → trial → paying.
-- Anonymous-auth users are created when someone starts the free test,
-- so anonymous_visitors ≈ "started a free test without an account".
create view public.v_funnel as
select
  (select count(*) from auth.users)                                as total_users,
  (select count(*) from auth.users where is_anonymous)             as anonymous_visitors,
  (select count(*) from auth.users where not is_anonymous)         as signups,
  (select count(distinct user_id) from public.subscriptions)       as ever_started_trial,
  (select count(distinct user_id) from public.subscriptions
     where status = 'trialing')                                    as in_trial_now,
  (select count(distinct user_id) from public.subscriptions
     where status = 'active')                                      as paying_now,
  (select count(distinct user_id) from public.attempts)            as took_a_test;

-- Owner-only: query these in the Supabase SQL editor.
revoke all on public.v_question_difficulty from anon, authenticated;
revoke all on public.v_ka_performance      from anon, authenticated;
revoke all on public.v_funnel              from anon, authenticated;
