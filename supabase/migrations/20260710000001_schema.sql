-- ================================================================
-- PMP Prep AI — core schema
-- profiles · billing_customers · subscriptions · questions ·
-- attempts · attempt_answers · entitlement helpers · RLS
-- ================================================================

-- ---------- profiles ----------
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  email        text,
  display_name text,
  created_at   timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;

-- "update of email" included so anonymous→email conversion backfills profiles.email
create trigger on_auth_user_created
  after insert or update of email on auth.users
  for each row execute function public.handle_new_user();

create policy "read own profile"
  on public.profiles for select using (id = auth.uid());
create policy "update own profile"
  on public.profiles for update using (id = auth.uid());

-- ---------- billing_customers (user ↔ Stripe customer) ----------
create table public.billing_customers (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text not null unique,
  created_at         timestamptz not null default now()
);
alter table public.billing_customers enable row level security;
-- no policies: Edge Functions (service role) only

-- ---------- subscriptions (OUR entitlement source of truth) ----------
create table public.subscriptions (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references auth.users(id) on delete cascade,
  stripe_customer_id     text not null,
  stripe_subscription_id text not null unique,
  price_id               text,
  -- trialing | active | past_due | canceled | incomplete | incomplete_expired | unpaid | paused
  status                 text not null,
  cancel_at_period_end   boolean not null default false,
  trial_end              timestamptz,
  current_period_start   timestamptz,
  current_period_end     timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index subscriptions_user_idx on public.subscriptions (user_id);
alter table public.subscriptions enable row level security;
create policy "read own subscription"
  on public.subscriptions for select using (user_id = auth.uid());
-- writes: service role only (stripe-webhook)

-- ---------- entitlement helpers ----------
-- Used by RLS on questions AND (via the wrapper) by the client.
-- 1-day grace on current_period_end tolerates webhook lag at renewal.
create or replace function public.is_premium(uid uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions
    where user_id = uid
      and status in ('trialing', 'active')
      and (current_period_end is null
           or current_period_end > now() - interval '1 day')
  );
$$;
revoke execute on function public.is_premium(uuid) from public, anon, authenticated;

create or replace function public.get_my_entitlement()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_premium(auth.uid());
$$;
grant execute on function public.get_my_entitlement() to anon, authenticated;

-- ---------- questions ----------
create table public.questions (
  id             uuid primary key default gen_random_uuid(),
  question       text not null,
  options        jsonb not null check (
                   jsonb_typeof(options) = 'array'
                   and jsonb_array_length(options) between 2 and 6
                 ),
  answer         smallint not null check (answer >= 0),
  explanation    text not null default '',
  knowledge_area text not null default 'General',
  process_group  text not null default '',
  is_free        boolean not null default false,
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);
create index questions_free_idx on public.questions (is_free) where active;
alter table public.questions enable row level security;
-- Anonymous + free users read only the free pool; premium reads everything active.
create policy "read free or premium"
  on public.questions for select
  using (active and (is_free or public.is_premium(auth.uid())));
-- no write policies: content managed via seed script / SQL editor (service role)

-- ---------- attempts ----------
create table public.attempts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  mode           smallint not null,        -- requested size: 10 | 30 | 60 | 180
  question_count int not null,
  correct_count  int not null,             -- revealed answers excluded (lib/score.js semantics)
  score_pct      smallint not null,
  started_at     timestamptz,
  finished_at    timestamptz not null default now()
);
create index attempts_user_idx on public.attempts (user_id, finished_at desc);
alter table public.attempts enable row level security;
-- "authenticated" includes anonymous-auth users → free-test inserts work pre-signup
create policy "insert own attempt"
  on public.attempts for insert with check (user_id = auth.uid());
create policy "read own attempts"
  on public.attempts for select using (user_id = auth.uid());

-- ---------- attempt_answers ----------
create table public.attempt_answers (
  id                 bigint generated always as identity primary key,
  attempt_id         uuid not null references public.attempts(id) on delete cascade,
  question_id        uuid not null references public.questions(id),
  position           int not null,
  selected           smallint,             -- null = skipped
  revealed           boolean not null default false,
  correct            boolean not null,
  time_spent_seconds int
);
create index attempt_answers_attempt_idx  on public.attempt_answers (attempt_id);
create index attempt_answers_question_idx on public.attempt_answers (question_id);
alter table public.attempt_answers enable row level security;
create policy "insert own answers"
  on public.attempt_answers for insert
  with check (exists (
    select 1 from public.attempts a
    where a.id = attempt_id and a.user_id = auth.uid()
  ));
create policy "read own answers"
  on public.attempt_answers for select
  using (exists (
    select 1 from public.attempts a
    where a.id = attempt_id and a.user_id = auth.uid()
  ));
