// Creates a Stripe Checkout session for the Premium subscription.
// Auth: Supabase JWT (verify_jwt = true). Anonymous users are rejected —
// the account becomes the Stripe customer, so it must be permanent.
import {
  stripe,
  requireUser,
  getOrCreateCustomer,
  corsHeaders,
  json
} from "../_shared/stripe.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const user = await requireUser(req);
  if (!user) return json({ error: "Not authenticated" }, 401);
  if ((user as { is_anonymous?: boolean }).is_anonymous) {
    return json({ error: "Create an account before subscribing." }, 403);
  }

  let plan: string;
  try {
    ({ plan } = await req.json());
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }
  const priceId =
    plan === "monthly"
      ? Deno.env.get("STRIPE_PRICE_MONTHLY")
      : plan === "annual"
        ? Deno.env.get("STRIPE_PRICE_ANNUAL")
        : null;
  if (!priceId) return json({ error: "Unknown plan" }, 400);

  const siteUrl = Deno.env.get("SITE_URL") ?? "";

  try {
    const customer = await getOrCreateCustomer(user);
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data: {
        trial_period_days: 7,
        metadata: { supabase_uid: user.id }
      },
      // Card required up front per product decision (trial converts unless canceled).
      payment_method_collection: "always",
      allow_promotion_codes: true,
      success_url: `${siteUrl}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}?checkout=cancel`
    });
    return json({ url: session.url });
  } catch (err) {
    console.error("checkout session failed:", err);
    return json({ error: "Could not create checkout session" }, 500);
  }
});
