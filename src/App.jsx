import { useCallback, useEffect, useRef, useState } from "react";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import Toast from "./components/Toast.jsx";
import Home from "./views/Home.jsx";
import Setup from "./views/Setup.jsx";
import Test from "./views/Test.jsx";
import Results from "./views/Results.jsx";
import About from "./views/About.jsx";
import Contact from "./views/Contact.jsx";
import Auth from "./views/Auth.jsx";
import Pricing from "./views/Pricing.jsx";
import Account from "./views/Account.jsx";
import { loadTheme, saveTheme, shuffle, FREE_TEST_SIZE } from "./lib/bank.js";
import { useAuth } from "./lib/auth.jsx";
import {
  fetchQuestions,
  saveAttempt,
  stashPendingAttempt,
  takePendingAttempt,
  clearPendingAttempt
} from "./lib/api.js";

export default function App() {
  const {
    enabled,
    user,
    isAnonymous,
    loading: authLoading,
    recovery,
    ensureAnonymousSession,
    refreshEntitlement
  } = useAuth();

  const [view, setView] = useState("home");
  const [authIntent, setAuthIntent] = useState("home");
  const [theme, setTheme] = useState(loadTheme);
  const [testQuestions, setTestQuestions] = useState(null);
  const [testSize, setTestSize] = useState(0);
  const [records, setRecords] = useState([]);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const startedAtRef = useRef(null);
  const checkoutHandled = useRef(false);
  const pendingHandled = useRef(false);
  const testActive = view === "test";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    const warn = (e) => {
      if (testActive) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [testActive]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  }, []);

  const navigate = useCallback(
    (target) => {
      if (testActive && target !== "test") {
        if (!window.confirm("A test is in progress. Leave and discard it?")) return;
      }
      if (target === "auth" || target === "pricing") setAuthIntent("home");
      setView(target);
      window.scrollTo({ top: 0 });
    },
    [testActive]
  );

  // Stripe Checkout returns to the SPA with ?checkout=success|cancel.
  useEffect(() => {
    if (checkoutHandled.current) return;
    const params = new URLSearchParams(window.location.search);
    const checkout = params.get("checkout");
    if (!checkout) return;
    checkoutHandled.current = true;
    window.history.replaceState({}, "", window.location.pathname);
    if (checkout === "success") {
      showToast("Premium activated. Your 5-day free trial has started.");
      refreshEntitlement().then(() => setView("account"));
    } else {
      showToast("Checkout canceled. No charge was made.");
      setView("pricing");
    }
  }, [showToast, refreshEntitlement]);

  // Restore a free-test attempt after an OAuth redirect (page reloads, React
  // state is gone; the attempt payload survived in localStorage).
  // Also covers "signed into a different existing account at the gate":
  // the attempt in the DB belongs to the abandoned anonymous uid, so it is
  // re-inserted under the account that actually signed in.
  useEffect(() => {
    if (!enabled || authLoading || pendingHandled.current) return;
    if (!user || isAnonymous) return;
    const pending = takePendingAttempt();
    if (!pending) return;
    pendingHandled.current = true;
    (async () => {
      try {
        if (pending.ownerUid && pending.ownerUid !== user.id) {
          await saveAttempt({
            records: pending.records,
            mode: pending.mode,
            startedAt: pending.startedAt
          });
        }
      } catch (err) {
        showToast(err.message);
      } finally {
        clearPendingAttempt();
        // Fresh page load (OAuth return): restore the results the user
        // was gated on. Mid-session conversion: records already on screen.
        if (records.length === 0 && pending.records.length > 0) {
          setRecords(pending.records);
          setView("results");
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, authLoading, user, isAnonymous]);

  const startTest = async (size) => {
    try {
      if (enabled && size === FREE_TEST_SIZE) await ensureAnonymousSession();
      const bank = await fetchQuestions();
      const n = Math.min(size, bank.length);
      if (n === 0) {
        showToast("No questions available right now — try again shortly.");
        return;
      }
      if (n < size) {
        showToast(`Only ${bank.length} questions available — starting a ${n}-question test.`);
      }
      startedAtRef.current = Date.now();
      setTestQuestions(shuffle(bank).slice(0, n));
      setTestSize(size);
      setView("test");
      window.scrollTo({ top: 0 });
    } catch (err) {
      showToast(err.message);
    }
  };

  const finishTest = async (recs) => {
    setTestQuestions(null);
    if (!recs.length) {
      setView("setup");
      window.scrollTo({ top: 0 });
      return;
    }
    if (enabled && user) {
      try {
        await saveAttempt({
          records: recs,
          mode: testSize,
          startedAt: startedAtRef.current
        });
      } catch (err) {
        showToast(err.message);
      }
      if (isAnonymous) {
        // Snapshot for the signup gate: survives the OAuth redirect and
        // powers the "sign into an existing account" re-insert path.
        stashPendingAttempt({
          ownerUid: user.id,
          records: recs,
          mode: testSize,
          startedAt: startedAtRef.current
        });
      }
    }
    setRecords(recs);
    setView("results");
    window.scrollTo({ top: 0 });
  };

  const goAuth = useCallback((intent = "home") => {
    setAuthIntent(intent);
    setView("auth");
    window.scrollTo({ top: 0 });
  }, []);

  // Arriving from a password-reset email: drop the user on the auth view,
  // where Auth renders the "set a new password" form while recovery holds.
  useEffect(() => {
    if (recovery) {
      setView("auth");
      window.scrollTo({ top: 0 });
    }
  }, [recovery]);

  return (
    <>
      <Header
        view={view}
        navigate={navigate}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
      />
      {view === "home" && <Home navigate={navigate} startTest={startTest} />}
      {view === "setup" && (
        <Setup startTest={startTest} navigate={navigate} goAuth={goAuth} />
      )}
      {view === "test" && testQuestions && (
        <Test
          questions={testQuestions}
          size={testSize}
          onFinish={finishTest}
          showToast={showToast}
        />
      )}
      {view === "results" && (
        <Results records={records} navigate={navigate} showToast={showToast} />
      )}
      {view === "about" && <About />}
      {view === "contact" && <Contact />}
      {view === "auth" && (
        <Auth navigate={navigate} intent={authIntent} showToast={showToast} />
      )}
      {view === "pricing" && (
        <Pricing navigate={navigate} goAuth={goAuth} showToast={showToast} />
      )}
      {view === "account" && (
        <Account navigate={navigate} showToast={showToast} />
      )}
      <Footer navigate={navigate} />
      <Toast message={toast} />
    </>
  );
}
