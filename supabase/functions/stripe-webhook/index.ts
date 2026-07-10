// Stripe webhook → upserts our `subscriptions` table (the entitlement
// source of truth). verify_jwt = false: Stripe authenticates via the
// webhook signature, verified below.
//
// Register in Stripe for events:
//   checkout.session.completed
//   customer.subscription.created / updated / deleted
import Stripe from "npm:stripe@17";
import { stripe, serviceClient, json } from "../_shared/stripe.ts";

const epochToIso = (n: number | null | undefined) =>
  typeof n === "number" ? new Date(n * 1000).toISOString() : null;

async function upsertSubscription(sub: Stripe.Subscription, statusOverride?: string) {
  const db = serviceClient();
  const customerId =
    typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  // Resolve the owning user: metadata first, billing_customers fallback.
  let userId = sub.metadata?.supabase_uid ?? null;
  if (!userId) {
    const { data } = await db
      .from("billing_customers")
      .select("user_id")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();
    userId = data?.user_id ?? null;
  }
  if (!userId) {
    console.error(`No user found for Stripe customer ${customerId} — skipping.`);
    return;
  }

  // Stripe API ≥ 2025-03 ("basil") moved current_period_* onto the
  // subscription item; older versions keep them on the subscription.
  const item = sub.items?.data?.[0] as
    | (Stripe.SubscriptionItem & {
        current_period_start?: number;
        current_period_end?: number;
      })
    | undefined;
  const legacy = sub as Stripe.Subscription & {
    current_period_start?: number;
    current_period_end?: number;
  };
  const periodStart = item?.current_period_start ?? legacy.current_period_start;
  const periodEnd = item?.current_period_end ?? legacy.current_period_end;

  const { error } = await db.from("subscriptions").upsert(
    {
      user_id: userId,
      stripe_customer_id: customerId,
      stripe_subscription_id: sub.id,
      price_id: item?.price?.id ?? null,
      status: statusOverride ?? sub.status,
      cancel_at_period_end: sub.cancel_at_period_end ?? false,
      trial_end: epochToIso(sub.trial_end),
      current_period_start: epochToIso(periodStart),
      current_period_end: epochToIso(periodEnd),
      updated_at: new Date().toISOString()
    },
    { onConflict: "stripe_subscription_id" }
  );
  if (error) throw error;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const signature = req.headers.get("stripe-signature");
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
  const body = await req.text();

  let event: Stripe.Event;
  try {
    // Async variant required on Deno (SubtleCrypto).
    event = await stripe.webhooks.constructEventAsync(body, signature ?? "", secret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return json({ error: "Invalid signature" }, 400);
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode === "subscription" && session.subscription) {
          const subId =
            typeof session.subscription === "string"
              ? session.subscription
              : session.subscription.id;
          const sub = await stripe.subscriptions.retrieve(subId);
          await upsertSubscription(sub);
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
        await upsertSubscription(event.data.object as Stripe.Subscription);
        break;
      case "customer.subscription.deleted":
        await upsertSubscription(
          event.data.object as Stripe.Subscription,
          "canceled"
        );
        break;
      default:
        // Unhandled event types are acknowledged so Stripe stops retrying.
        break;
    }
    return json({ received: true });
  } catch (err) {
    console.error(`Handling ${event.type} failed:`, err);
    // Non-2xx → Stripe retries with backoff, which is what we want here.
    return json({ error: "Handler failed" }, 500);
  }
});
