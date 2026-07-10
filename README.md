# PMP Prep AI

AI-powered practice tests for the Project Management Professional (PMP)® certification exam.
React + Vite SPA backed by Supabase (auth, Postgres, RLS) with Stripe subscriptions.

## Features

- **Free tier**: instant 10-question practice test (one per knowledge area) — no account needed
  to start; sign up to see your results
- **Premium** (subscription, 7-day trial): full question bank, all modes — Quick Practice (30),
  Half Exam (60), Full Exam Simulation (180) — and results history
- 1:30 per question with automatic advance when there's no interaction — real exam pacing
- Show Answer button with explanations on every question
- Results with score, knowledge-area breakdown, and full question review
- Accounts: email/password + Google; a free-test attempt taken anonymously survives signup
- Light + dark theme, remembers your preference

Without `VITE_SUPABASE_*` env vars the app runs in **offline dev mode** — local questions,
no auth, no persistence — so `npm run dev` works with zero setup.

## Getting started

```bash
npm install
npm run dev        # local dev server at http://localhost:5173 (offline mode)
npm run build      # production build in dist/
npm run preview    # preview the production build
```

Requires Node.js 18+.

## Backend setup (Supabase + Stripe)

1. Create a Supabase project, then copy `.env.example` → `.env.local` and fill in
   `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`.
2. In the dashboard: enable Email auth (confirm email ON), **Anonymous sign-ins**, and
   optionally Google OAuth. Set the Site URL + redirect URLs (production URL, `http://localhost:5173`).
3. Apply the schema: `supabase link --project-ref <ref>` then `supabase db push`.
4. Seed the questions:
   `SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/seed-questions.mjs`
5. Stripe (test mode): create a "Premium" product with monthly + annual prices, then
   `supabase secrets set STRIPE_SECRET_KEY=… STRIPE_WEBHOOK_SECRET=… STRIPE_PRICE_MONTHLY=… STRIPE_PRICE_ANNUAL=… SITE_URL=…`
   and `supabase functions deploy create-checkout-session create-portal-session stripe-webhook`.
   Register the webhook in Stripe for `checkout.session.completed` and
   `customer.subscription.created/updated/deleted`.

Full runbook (analytics queries, anonymous-user cleanup, RLS smoke test):
[docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md).

## Deploying

### GitHub Pages

1. Push this project to a GitHub repository (default branch `main`).
2. In the repo: **Settings → Pages → Source → GitHub Actions**.
3. Add repo **Variables** (Settings → Secrets and variables → Actions → Variables):
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
4. Done — the included workflow (`.github/workflows/deploy.yml`) builds and deploys on every push to `main`.

Your site will be at `https://<user>.github.io/<repo>/`.

### GitLab Pages

Same idea: push, set the two variables under **Settings → CI/CD → Variables** — the included
`.gitlab-ci.yml` publishes Pages on every push to the default branch.

### Anywhere else

`npm run build` produces a static `dist/` folder. Drag it into Netlify, or serve it from any
static host. The build uses relative paths (`base: "./"`), so it works from any sub-path.

## Adding questions

Edit `src/data/questions.json` and re-run the seed script (pre-launch; `--force` replaces the
bank), or insert rows into the `questions` table via the Supabase SQL editor. Format:

```json
[
  {
    "question": "Your question text?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": 1,
    "explanation": "Why option B (index 1) is correct.",
    "knowledgeArea": "Risk",
    "processGroup": "Planning"
  }
]
```

`answer` is the zero-based index of the correct option. The first question of each knowledge
area in the JSON becomes part of the 10-question free pool (`is_free`).

## Documentation

Full project documentation lives in [`docs/`](docs/PROJECT_OVERVIEW.md): what was built and why,
architecture diagrams, timer semantics, verification, the ops runbook, and seven ADRs covering
the key technical decisions ([`docs/adr/`](docs/adr/)).

## Project structure

```
├── index.html                  # entry page
├── vite.config.js              # Vite config (relative base for Pages)
├── .github/workflows/deploy.yml# GitHub Pages CI (injects VITE_ vars)
├── .gitlab-ci.yml              # GitLab Pages CI
├── .env.example                # Supabase env template
├── public/favicon.svg
├── docs/                       # project documentation + ADRs + diagrams
├── scripts/seed-questions.mjs  # questions.json → Supabase (10 marked free)
├── supabase/
│   ├── migrations/             # schema + RLS + analytics views
│   └── functions/              # Stripe: checkout, webhook, billing portal
└── src/
    ├── main.jsx                # React entry (AuthProvider wrap)
    ├── App.jsx                 # views, theme, test lifecycle, checkout returns
    ├── styles/global.css       # design system (light/dark tokens)
    ├── data/questions.json     # seed source + offline dev fallback
    ├── lib/
    │   ├── supabase.js         # client singleton (null → offline mode)
    │   ├── auth.jsx            # AuthProvider: session, entitlement, anonymous linking
    │   ├── api.js              # questions, attempts, history, pending-attempt stash
    │   ├── bank.js             # local bank, shuffle, theme persistence
    │   └── score.js            # pure scoring logic (unit-testable)
    ├── components/             # Header (account menu), Footer, Toast
    └── views/                  # Home, Setup, Test, Results (signup gate),
                                #   Auth, Pricing, Account, About, Contact
```

## Note on questions

The built-in questions are original study questions written in the style of the PMP exam.
They are not actual exam questions — PMI exam content is confidential and copyrighted.
PMP® is a registered mark of the Project Management Institute, Inc.
