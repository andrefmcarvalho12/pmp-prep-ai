# PMP Prep AI — Project Documentation

**Date:** 2026-07-08
**Author:** André Carvalho (built with Claude)
**Status:** Delivered — pending first CI build

---

## 1. Summary

PMP Prep AI is a practice-test website for the Project Management Professional (PMP)® certification exam. It simulates the real exam's format and pacing: users take timed multiple-choice tests, reveal answers with explanations on demand, and get a results report that breaks performance down by knowledge area.

The project was delivered in two iterations. The first was a self-contained single HTML file used to validate the product idea and the test-engine behavior. The second — the current codebase — is a production-ready React + Vite single-page application with a modern light/dark design, structured for deployment to GitHub Pages or GitLab Pages via the CI configurations included in the repository.

## 2. Background and requirements

The specification (from *PMP Training Website.docx*) asked for a website where users practice for the PMP exam, with the following functional requirements. The real exam context matters for the design: 180 multiple-choice questions, 230 minutes, two 10-minute breaks — roughly 1 minute 17 seconds per question.

| # | Requirement | Implementation |
|---|-------------|----------------|
| R1 | User can start a new test | Setup view with three modes: 30, 60, or 180 questions |
| R2 | Random questions appear once the test starts | Fisher–Yates shuffle over the full question bank on every test start |
| R3 | 1:30 to read and answer; auto-advance if the user doesn't interact | Per-question 90-second countdown; advances automatically at 0:00 **only when there was no interaction** |
| R4 | A button on screen reveals the answer | "Show Answer" button reveals the correct option and an explanation |
| R5 | Practice tests follow the real test format | Full 180-question mode, exam-style question card, progress bar, per-question timer |

One requirement changed during implementation: the spec suggested sourcing questions from the internet. Real PMP exam questions are PMI-copyrighted, so the site ships with an original question bank instead, plus a JSON import feature so the owner can add questions from licensed materials (see [ADR-003](adr/ADR-003-original-question-bank.md)).

## 3. What was built

### Iteration 1 — single-file prototype

The first deliverable was one self-contained HTML file (`pmp-prep-ai.html`, vanilla JS, no dependencies) implementing the complete product: landing page styled after the provided mockup, three test modes, the 90-second timer with auto-advance, answer reveal, scoring, and JSON question import. Its logic was verified with an automated Node.js harness before delivery. This file remains useful as a zero-install offline version.

### Iteration 2 — deployable React + Vite application

The prototype was then re-architected into a proper project so it can be put online and maintained:

```
├── index.html                   # entry page (Inter font, meta, favicon)
├── vite.config.js               # relative base "./" for Pages sub-paths
├── package.json                 # react 18, vite 5
├── .github/workflows/deploy.yml # GitHub Pages pipeline
├── .gitlab-ci.yml               # GitLab Pages pipeline
├── public/favicon.svg
├── docs/                        # this documentation + ADRs
└── src/
    ├── main.jsx                 # React entry point
    ├── App.jsx                  # view switching, theme, bank state, toasts
    ├── styles/global.css        # design system: light/dark tokens, components
    ├── data/questions.json      # 60 built-in questions
    ├── lib/bank.js              # bank loading, import validation, shuffle, theme persistence
    ├── lib/score.js             # pure scoring logic (unit-testable without React)
    ├── components/              # Header, Footer, Toast
    └── views/                   # Home, Setup, Test, Results, About, Contact
```

The functional behavior is identical to the verified prototype; the code was restructured, not rewritten from scratch. Scoring and validation logic was deliberately extracted into dependency-free modules (`lib/`) so it can be tested in plain Node.js.

## 4. Architecture

> **Updated 2026-07-10:** the client-side-only architecture ([ADR-001](adr/ADR-001-client-side-only-spa.md)) is superseded. The app is now a freemium product: a static SPA backed by **Supabase** (Postgres + Auth + Row Level Security + Edge Functions, [ADR-006](adr/ADR-006-supabase-backend.md)) with **Stripe** subscriptions ([ADR-007](adr/ADR-007-stripe-subscriptions.md)). Views are still switched through React state rather than a URL router ([ADR-004](adr/ADR-004-no-router-state-views.md)).

### Tiers

| Capability | Anonymous / Free account | Premium (trialing or active) |
|---|---|---|
| Free Practice (10 questions, one per knowledge area) | ✅ instant, no account needed | ✅ |
| See results | after signup (results gate) | ✅ |
| 30 / 60 / 180-question modes | 🔒 upgrade | ✅ |
| Question bank visible via API (RLS-enforced) | 10 free rows | all active rows |
| Results history (Account view) | — | ✅ |

The enforcement point is **RLS in Postgres**, not the UI: the `questions` select policy is `active AND (is_free OR is_premium(auth.uid()))`, and `is_premium()` reads only our `subscriptions` table, which the Stripe webhook maintains. Swapping payment providers touches the two webhook-side functions and nothing else.

### Backend data flow

```mermaid
flowchart LR
    SPA["React SPA (static Pages hosting)"] -->|supabase-js: auth, REST| SB["Supabase<br/>Postgres + RLS · Auth"]
    SPA -->|invoke| CF["Edge Functions<br/>create-checkout-session<br/>create-portal-session"]
    CF --> STR["Stripe<br/>Checkout · Billing Portal"]
    STR -->|webhook (signed)| WH["Edge Function<br/>stripe-webhook"]
    WH -->|service role upsert| SUBS[("subscriptions<br/>entitlement source of truth")]
    SB --- SUBS
```

### Instant free test → signup funnel

Starting the free test with no session calls `signInAnonymously()`; the attempt is persisted under the anonymous uid at finish. The results screen shows a signup gate: the email path converts the anonymous user **in place** (same uid — the attempt stays theirs); the Google path uses identity linking across the OAuth redirect, with a localStorage snapshot covering the redirect and the "signed into a different existing account" re-insert case.

### Component and data flow

```mermaid
flowchart TD
    main["main.jsx"] --> App["App.jsx<br/>view state · theme · question bank"]
    App --> Header
    App --> Footer
    App --> Toast
    App --> Home
    App --> Setup
    App --> Test
    App --> Results
    App --> About
    App --> Contact
    Setup -->|"import / validate"| bank["lib/bank.js"]
    Test -->|"recordFor()"| score["lib/score.js"]
    Results -->|"computeScore()<br/>breakdownByKnowledgeArea()"| score
    App -->|"builtinQuestions() · shuffle()"| bank
    bank --> data[("data/questions.json<br/>60 built-in questions")]
    bank --> ls[("localStorage<br/>imported questions · theme")]
```

### View flow

```mermaid
flowchart LR
    Home -->|"Take a Practice Test"| Setup
    Setup -->|"pick 30 / 60 / 180"| Test
    Test -->|"finish or End test"| Results
    Results -->|"Take Another Test"| Setup
    Results -->|"Back to Home"| Home
```

### Question lifecycle and timer semantics

The most nuanced requirement is R3. The timer must not punish a user who is thinking after having engaged with the question — it only auto-advances when the user did nothing at all:

```mermaid
sequenceDiagram
    participant U as User
    participant T as Test view
    participant K as 90s countdown

    T->>K: start (per question)
    alt user interacts (selects an option or clicks Show Answer)
        U->>T: interaction
        T->>T: mark question as interacted
        K-->>T: reaches 0:00 → timer stops, question stays
        U->>T: clicks Next
    else no interaction
        K-->>T: reaches 0:00 → auto-advance, toast shown
    end
    T->>T: record {selected, revealed, correct} → next question or Results
```

Two further scoring rules keep results honest: a question whose answer was revealed before answering is excluded from the correct count (tagged "Answer viewed" in the review), and skipped questions count against the score.

## 5. Design system

The visual design is a modernized evolution of the original mockup, built as plain CSS with custom properties — no CSS framework ([see global.css](../src/styles/global.css)).

Theming is token-based: `:root` defines the light palette and `[data-theme="dark"]` overrides it, so every component styles itself against semantic tokens (`--surface`, `--text-2`, `--border`, …) and switches theme with a single attribute change. The theme toggle honors the OS `prefers-color-scheme` on first visit and persists the user's choice to localStorage.

Key elements: Inter typeface; a blue→violet gradient (`#2563eb → #7c3aed`) used for primary buttons, the logo mark, stat numbers, and headline highlights; 14–20 px radius cards with soft shadows; micro-interactions (hover lifts, fade-up view transitions, pulsing timer under 15 seconds); and a sticky, blurred header.

## 6. Question bank

The bank contains 60 original questions — 6 for each of the 10 PMBOK knowledge areas (Integration, Scope, Schedule, Cost, Quality, Resource, Communications, Risk, Procurement, Stakeholder) — spanning all five process groups. Every question has four options, one correct zero-based `answer` index, and an `explanation` shown on reveal and in the results review.

The bank now lives in the Supabase `questions` table (seeded from `src/data/questions.json` by `scripts/seed-questions.mjs`; the JSON remains as seed source and offline dev fallback). Ten questions — the first of each knowledge area — are flagged `is_free` and form the free tier's pool. The former runtime JSON-import feature was removed with the move server-side ([ADR-006](adr/ADR-006-supabase-backend.md)); the owner extends the bank via the seed script or SQL editor. When the bank is smaller than the selected mode, the test uses all available questions and says so.

## 7. Verification

Because the delivery sandbox's network policy blocks the npm registry, `vite build` could not be executed during development. Verification was done in layers instead, and the first CI run (or a local `npm install && npm run build`) serves as the final build check.

| Layer | What was checked | Result |
|-------|------------------|--------|
| Prototype behavior | Full engine simulated in Node with a DOM stub: selection, reveal-lock, auto-advance on timeout, no auto-advance after interaction, results tags, oversized modes, import validation | Passed |
| Question bank | 60 questions, 6 × 10 knowledge areas, 4 options each, valid answer indexes, explanations present, no duplicates | Passed |
| Pure logic (`lib/bank.js`, `lib/score.js`) | Unit tests in Node: normalization of long/short key formats, rejection of malformed imports, shuffle is a non-mutating permutation, scoring edge cases (revealed, skipped, empty, 60/70% grade boundaries), knowledge-area breakdown totals | Passed |
| Static analysis | All relative imports resolve; all named imports exist in their source module; JSX components used are imported or defined; balanced delimiters per file (strings/comments stripped) | Passed |
| Config | Both CI YAML files parsed and validated; HTML entry checked for tag balance | Passed |

## 8. Deployment

```mermaid
flowchart LR
    push["git push (main)"] --> ci["GitHub Actions<br/>or GitLab CI"]
    ci --> install["npm install"]
    install --> build["vite build → dist/"]
    build --> pages["GitHub Pages / GitLab Pages"]
    pages --> users(("Users"))
```

Setup is one step per platform ([ADR-005](adr/ADR-005-pages-ci-deployment.md)): on GitHub, set **Settings → Pages → Source → GitHub Actions** and push; on GitLab, just push — `.gitlab-ci.yml` publishes Pages from the default branch. The Vite `base: "./"` setting makes the same build work from any sub-path or host, so a Netlify/Vercel deployment of `dist/` also works unchanged.

## 9. Known limitations and next steps

Current limitations: the question bank (60) is smaller than a full exam (180), so the full simulation reuses the whole bank until the owner seeds more questions; there is no per-exam total countdown (230 min) — pacing is enforced per question; "AI-powered" today means curated randomization, not adaptive selection; and the tax posture for live payments is undecided (see ADR-007 — resolve before switching Stripe to live keys).

Natural next steps, roughly in value order: grow the bank to 180+ premium questions; privacy policy + terms (accounts and payments create GDPR surface); a whole-exam countdown with the two 10-minute break points; adaptive question selection weighted toward weak knowledge areas (attempt_answers already stores per-question timing); progress-over-time charts on the Account view; and unit tests wired into CI (the logic in `lib/` is already test-ready).

## 10. Architecture Decision Records

| ADR | Decision |
|-----|----------|
| [ADR-001](adr/ADR-001-client-side-only-spa.md) | ~~Client-side-only SPA, no backend~~ — superseded by ADR-006 |
| [ADR-002](adr/ADR-002-react-vite.md) | React + Vite over the single-file prototype |
| [ADR-003](adr/ADR-003-original-question-bank.md) | Original question bank instead of scraped content (extension now via seed script — see ADR-006) |
| [ADR-004](adr/ADR-004-no-router-state-views.md) | State-based views, no URL router |
| [ADR-005](adr/ADR-005-pages-ci-deployment.md) | GitHub/GitLab Pages with committed CI pipelines |
| [ADR-006](adr/ADR-006-supabase-backend.md) | Supabase backend: auth (incl. anonymous), Postgres + RLS entitlement, Edge Functions |
| [ADR-007](adr/ADR-007-stripe-subscriptions.md) | Stripe via Checkout + webhook-owned `subscriptions` entitlement table |

## 11. Ops runbook (backend)

- **Environment**: SPA needs `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (see `.env.example`; CI: GitHub repo *Variables* / GitLab CI variables). Without them the app runs the offline dev fallback (local questions, no auth/persistence).
- **Migrations**: `supabase link --project-ref <ref>` once, then `supabase db push`.
- **Seed the bank**: `SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/seed-questions.mjs` (60 questions, 10 marked free — one per knowledge area). Extend the bank by editing `src/data/questions.json` and re-seeding pre-launch, or inserting rows via the SQL editor after.
- **Edge Function secrets**: `supabase secrets set STRIPE_SECRET_KEY=… STRIPE_WEBHOOK_SECRET=… STRIPE_PRICE_MONTHLY=… STRIPE_PRICE_ANNUAL=… SITE_URL=…`, then `supabase functions deploy create-checkout-session create-portal-session stripe-webhook`. Register the webhook URL in Stripe for `checkout.session.completed` and `customer.subscription.created/updated/deleted`.
- **Analytics** (SQL editor): `select * from v_funnel;` · `select * from v_question_difficulty order by pct_correct nulls last;` · `select * from v_ka_performance;`
- **Anonymous-user cleanup** (periodic, SQL editor): `delete from auth.users where is_anonymous and created_at < now() - interval '30 days';` — attempts cascade.
- **RLS smoke test** (after any policy change): a request with only the anon key must return exactly the free pool: `curl "$SUPABASE_URL/rest/v1/questions?select=id" -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY"` → 10 rows.

---

*PMP® is a registered mark of the Project Management Institute, Inc. This is an independent study tool; its questions are original and are not actual exam content.*
