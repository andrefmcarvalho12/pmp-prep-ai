# ADR-006: Adopt Supabase as the hosted backend

**Status:** Accepted — supersedes [ADR-001](ADR-001-client-side-only-spa.md)
**Date:** 2026-07-10
**Deciders:** André Carvalho

## Context

ADR-001 chose a client-side-only SPA and committed to revisiting "if multi-user or cross-device requirements appear." They have: the product is becoming a freemium business — instant free 10-question test, Premium subscription for the full bank — which requires accounts, a central question bank with tiered access, persisted attempts for results history, and analytics over customers and questions (funnel, per-question difficulty, knowledge-area performance).

Constraints carried forward: the frontend should stay a static SPA on free Pages hosting (ADR-005), the state-view architecture should survive (ADR-004), and operational burden must stay near zero for a solo owner.

## Decision

Use **Supabase** (hosted): Postgres for data, Supabase Auth for accounts (email/password + Google OAuth + **anonymous sign-ins**), **Row Level Security as the entitlement enforcement point**, and Edge Functions for payment-provider calls (ADR-007). The SPA talks to Supabase directly via `@supabase/supabase-js`; there is no application server.

Key mechanics:

- **Instant free test**: starting the free test calls `signInAnonymously()`; the attempt is saved under the anonymous uid. At the results gate, email signup converts the anonymous user **in place** (`updateUser` — same uid, attempt rows never move); Google uses `linkIdentity`. A localStorage snapshot (`pmpPendingAttempt`) survives the OAuth full-page redirect and powers the "signed into a different existing account" re-insert path.
- **Tiered question access**: `questions.is_free` flags the 10-question free pool (one per knowledge area). The RLS select policy — `active AND (is_free OR is_premium(auth.uid()))` — is the gate; free and anonymous callers can read exactly 10 rows, premium the full bank.
- **Entitlement**: `is_premium(uid)` (SECURITY DEFINER) consults our `subscriptions` table only — never the payment provider (see ADR-007).
- **Analytics**: SQL views (`v_question_difficulty`, `v_ka_performance`, `v_funnel`) with client grants revoked; queried in the Supabase SQL editor.
- **Dev fallback**: without `VITE_SUPABASE_*` env vars the app serves the local `questions.json` (all 60, no auth, no persistence), keeping `npm run dev` usable offline.

## Options Considered

### Option A: Supabase (chosen)

| Dimension | Assessment |
|-----------|------------|
| Complexity | Low-medium (managed auth/DB; RLS is the main design surface) |
| Cost | Free tier to start; usage-based after |
| Scalability | Fine for this product class |
| Team familiarity | Medium |

**Pros:** Postgres = real SQL analytics; auth (incl. anonymous + identity linking) built in; RLS enforces tiering server-side with no API layer to write; static SPA hosting unchanged; Edge Functions cover the payment webhook.
**Cons:** vendor coupling (mitigated: plain Postgres + isolated `lib/` data access); RLS mistakes are security bugs — policies must be tested.

### Option B: Firebase

| Dimension | Assessment |
|-----------|------------|
| Complexity | Low-medium |
| Cost | Free tier, then usage-based |
| Scalability | Excellent |
| Team familiarity | Low |

**Pros:** mature auth, generous free tier.
**Cons:** Firestore is NoSQL — the analytics this decision exists to enable (joins, funnels, per-question aggregates) become export-and-process work instead of SQL views.

### Option C: Custom Node API + Postgres

| Dimension | Assessment |
|-----------|------------|
| Complexity | High |
| Cost | Monthly hosting + ops from day one |
| Scalability | Fine |
| Team familiarity | Medium |

**Pros:** full control, no vendor coupling.
**Cons:** auth, session management, and an API layer written and operated by hand; slowest to ship; contradicts the zero-ops constraint.

## Trade-off Analysis

The decisive factors are SQL analytics, built-in auth with anonymous conversion (which maps exactly onto the instant-free-test funnel), and keeping the static-hosting deployment story. Supabase is the only option that delivers all three without an application server. The accepted risks: RLS policy correctness is now security-critical (mitigated by the verification gates: anon-key probes must return exactly the free pool), and answer/explanation fields necessarily ship to the client for readable rows because the product has a Show Answer feature — the protection RLS provides is against bulk premium-bank reads, not against a user inspecting the answers of questions they may legitimately see.

## Consequences

- Accounts, cross-device history, and centralized questions exist; GDPR surface appears (user emails + attempt data) — privacy policy needed before launch.
- The **JSON question-import feature is removed** (amends ADR-003's extension mechanism): locally imported questions would bypass entitlement, have no `questions.id` for `attempt_answers` FKs, and pollute analytics. The owner now extends the bank via `scripts/seed-questions.mjs` / SQL editor.
- `src/data/questions.json` remains as seed source and offline dev fallback.
- Ops runbook additions: seed script, anonymous-user cleanup (`delete from auth.users where is_anonymous and created_at < now() - interval '30 days'`), analytics views.
- Scoring/validation logic stays in dependency-free `lib/` modules (ADR-001's action item), preserving unit-testability.

## Action Items

1. [x] Schema + RLS migrations (`supabase/migrations/`)
2. [x] Seed script marking the 10-question free pool
3. [x] Anonymous → permanent account conversion flow in the SPA
4. [ ] RLS verification against a live project (anon probe returns exactly 10 rows)
5. [ ] Privacy policy + terms before public launch
