-- Fix: the `questions` RLS policy's USING clause calls is_premium(uuid)
-- as the querying role itself (anon/authenticated) — SECURITY DEFINER only
-- elevates privileges *inside* the function body, it doesn't grant callers
-- the right to invoke it. Migration 1 revoked EXECUTE too broadly, breaking
-- every read of `questions` for anon/authenticated with "permission denied
-- for function is_premium". Re-grant it; the function body still only
-- reveals a boolean, not subscription details, so this isn't a data leak —
-- just don't expose subscription *rows* to other users (already the case).
grant execute on function public.is_premium(uuid) to anon, authenticated;
