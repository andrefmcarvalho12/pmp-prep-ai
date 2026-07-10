# ADR-007: Stripe subscriptions via Checkout, with a webhook-owned entitlement table

**Status:** Accepted
**Date:** 2026-07-10
**Deciders:** André Carvalho

## Context

Premium is a paid subscription (one plan, monthly + annual prices, 7-day card-required free trial). A payment provider must handle checkout, recurring billing, trials, and self-service management. The integration must not leak provider specifics into the app: entitlement decisions (RLS on `questions`, UI gating) need a stable, local source of truth.

## Decision

Use **Stripe** with:

- **Stripe Checkout** (hosted page) for purchase — no card data ever touches the app.
- **Customer Billing Portal** for self-service (cancel, change plan, update card).
- A **webhook-owned `subscriptions` table** in our Postgres as the *only* entitlement source: the `stripe-webhook` Edge Function upserts on `checkout.session.completed` and `customer.subscription.created/updated/deleted`; `is_premium()` reads `status IN ('trialing','active')` with a 1-day grace on `current_period_end` for webhook lag. **Nothing in the app ever queries Stripe to decide access.**
- Three Edge Functions: `create-checkout-session` (rejects anonymous users — the account becomes the Stripe customer), `stripe-webhook` (signature-verified, `verify_jwt = false`), `create-portal-session`. The user↔customer mapping lives in `billing_customers`.

## Options Considered

### Option A: Stripe (chosen)

| Dimension | Assessment |
|-----------|------------|
| Complexity | Medium (three small functions) |
| Cost | ~2.9% + fixed per charge; no monthly fee |
| Scalability | Industry standard |
| Team familiarity | Medium |

**Pros:** best-documented API, full-featured test mode + CLI, hosted Checkout/Portal minimize PCI and UI work, lowest fees.
**Cons:** we are the merchant of record — **selling to EU consumers makes VAT registration/filing our obligation** (Stripe Tax can compute, not file).

### Option B: Paddle (merchant of record)

| Dimension | Assessment |
|-----------|------------|
| Complexity | Medium |
| Cost | ~5% + 50¢ per charge |
| Scalability | Fine |
| Team familiarity | Low |

**Pros:** Paddle is legally the seller — global VAT/sales tax handled entirely by them; ideal for a solo owner without a business entity.
**Cons:** higher fees; merchant approval process before selling; less standard tooling.

### Option C: Entitlement read live from Stripe (no local table)

**Pros:** no webhook, no sync bugs.
**Cons:** every access check becomes a slow, rate-limited network call; RLS cannot consult Stripe; total provider lock-in. Rejected outright.

## Trade-off Analysis

Stripe wins on development speed, test tooling, and fees; its real cost is tax compliance, which is deferred (not avoided) while validating. The webhook-owned table is the hedge: because RLS, the UI, and analytics only ever read `subscriptions`, swapping Stripe for Paddle later means rewriting the two write-side functions and nothing else. This containment was a design requirement, not an accident.

## Consequences

- Entitlement flips within seconds of webhook delivery; the 1-day grace prevents paid users losing access during renewal-webhook delays.
- Webhook must be idempotent (upsert on `stripe_subscription_id`) and returns non-2xx on handler failure so Stripe retries.
- Stripe API version note: on API ≥ 2025-03 ("basil"), `current_period_*` moved to subscription items — the webhook reads item-level first, subscription-level as fallback.
- Before charging real customers: decide the tax posture (register for EU OSS VAT + enable Stripe Tax, or migrate to a merchant of record while the swap is still cheap).

## Action Items

1. [x] Edge Functions (checkout, webhook, portal) with signature verification
2. [ ] Stripe product + monthly/annual prices (test mode) and secrets set via `supabase secrets set`
3. [ ] Webhook endpoint registered in Stripe dashboard with the four event types
4. [ ] Tax posture decision before switching to live keys
