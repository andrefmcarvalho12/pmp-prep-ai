import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// null → offline dev fallback: local questions.json, no auth, no persistence.
// detectSessionInUrl (default true) restores the session from the OAuth
// redirect hash — essential because this SPA has no router.
export const supabase = url && key ? createClient(url, key) : null;
