// Opens the Stripe Customer Billing Portal for the calling user
// (manage payment method, cancel, switch plan). verify_jwt = true.
import {
  stripe,
  serviceClient,
  requireUser,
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

  const db = serviceClient();
  const { data: mapping } = await db
    .from("billing_customers")
    .select("stripe_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!mapping) return json({ error: "No billing profile yet" }, 404);

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: mapping.stripe_customer_id,
      return_url: `${Deno.env.get("SITE_URL") ?? ""}?portal=return`
    });
    return json({ url: session.url });
  } catch (err) {
    console.error("portal session failed:", err);
    return json({ error: "Could not open billing portal" }, 500);
  }
});
