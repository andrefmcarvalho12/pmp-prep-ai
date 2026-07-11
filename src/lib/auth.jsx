import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "./supabase.js";

// AuthContext: session state + entitlement + the auth actions the views need.
// Anonymous sessions power the instant free test; email signup converts the
// anonymous user in place (same uid), Google uses identity linking.

const AuthContext = createContext(null);

const redirectTo = () =>
  window.location.origin + window.location.pathname;

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [isPremium, setIsPremium] = useState(false);
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(!!supabase);
  // True while the user is returning from a password-reset email: Supabase
  // creates a temporary recovery session and fires PASSWORD_RECOVERY, and we
  // hold in "set a new password" mode until updatePassword clears it.
  const [recovery, setRecovery] = useState(false);

  const refreshEntitlement = useCallback(async () => {
    if (!supabase) return;
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session || sess.session.user.is_anonymous) {
      setIsPremium(false);
      setSubscription(null);
      return;
    }
    const { data: premium } = await supabase.rpc("get_my_entitlement");
    setIsPremium(!!premium);
    const { data: subs } = await supabase
      .from("subscriptions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1);
    setSubscription(subs && subs.length ? subs[0] : null);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    refreshEntitlement();
  }, [session, refreshEntitlement]);

  const user = session?.user ?? null;
  const isAnonymous = !!user?.is_anonymous;

  // No-op when a session already exists; otherwise start an anonymous one so
  // the free test's attempt can be persisted before signup.
  const ensureAnonymousSession = useCallback(async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    if (data.session) return data.session;
    const { data: anon, error } = await supabase.auth.signInAnonymously();
    if (error) return null; // free questions are anon-readable; test still works
    return anon.session;
  }, []);

  // Sign-up: convert the anonymous user in place when one exists (attempt
  // rows keep their uid), plain signUp otherwise.
  const signUpWithEmail = useCallback(
    async (email, password) => {
      if (!supabase) throw new Error("Backend not configured.");
      const { data } = await supabase.auth.getSession();
      if (data.session?.user?.is_anonymous) {
        const { error } = await supabase.auth.updateUser({ email, password });
        if (error) throw error;
        const { data: refreshed } = await supabase.auth.getSession();
        setSession(refreshed.session);
        return { converted: true };
      }
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: redirectTo() }
      });
      if (error) throw error;
      return { converted: false };
    },
    []
  );

  const signInWithEmail = useCallback(async (email, password) => {
    if (!supabase) throw new Error("Backend not configured.");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  // Emails a reset link back to the app; the return trip fires
  // PASSWORD_RECOVERY (see onAuthStateChange) and lands in recovery mode.
  const sendPasswordReset = useCallback(async (email) => {
    if (!supabase) throw new Error("Backend not configured.");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectTo()
    });
    if (error) throw error;
  }, []);

  // Sets the new password using the recovery session, then leaves recovery mode.
  const updatePassword = useCallback(async (password) => {
    if (!supabase) throw new Error("Backend not configured.");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setRecovery(false);
  }, []);

  // linking=true → attach Google to the current anonymous user (same uid);
  // otherwise a normal OAuth sign-in. Both leave the page (redirect).
  const signInWithGoogle = useCallback(async ({ linking = false } = {}) => {
    if (!supabase) throw new Error("Backend not configured.");
    const opts = { redirectTo: redirectTo() };
    const { error } = linking
      ? await supabase.auth.linkIdentity({ provider: "google", options: opts })
      : await supabase.auth.signInWithOAuth({ provider: "google", options: opts });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setIsPremium(false);
    setSubscription(null);
  }, []);

  const value = {
    enabled: !!supabase,
    session,
    user,
    isAnonymous,
    isPremium,
    subscription,
    loading,
    recovery,
    ensureAnonymousSession,
    signUpWithEmail,
    signInWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    updatePassword,
    signOut,
    refreshEntitlement
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
