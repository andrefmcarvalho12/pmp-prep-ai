// Shared helpers for the Stripe Edge Functions (Deno runtime).
import Stripe from "npm:stripe@17";
import { createClient } from "jsr:@supabase/supabase-js@2";

export const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  // Deno has no Node http agent; fetch client is the supported transport.
  httpClient: Stripe.createFetchHttpClient()
});

// Service-role client: bypasses RLS. Used only for billing tables.
export function serviceClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } }
  );
}

// Resolves the calling user from the request's Authorization header.
export async function requireUser(req: Request) {
  const authHeader = req.headers.get("Authorization") ?? "";
  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } }
  );
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type"
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

// Reuse the caller's Stripe customer or create one, keeping the mapping in
// billing_customers so entitlement never depends on a Stripe lookup.
export async function getOrCreateCustomer(user: {
  id: string;
  email?: string;
}): Promise<string> {
  const db = serviceClient();
  const { data: existing } = await db
    .from("billing_customers")
    .select("stripe_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (existing) return existing.stripe_customer_id;

  const customer = await stripe.customers.create({
    email: user.email,
    metadata: { supabase_uid: user.id }
  });
  const { error } = await db
    .from("billing_customers")
    .insert({ user_id: user.id, stripe_customer_id: customer.id });
  if (error) {
    // Unique-violation race: another request created the mapping first.
    const { data: raced } = await db
      .from("billing_customers")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (raced) return raced.stripe_customer_id;
    throw error;
  }
  return customer.id;
}
