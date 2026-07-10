import BUILTIN from "../data/questions.json";

const THEME_KEY = "pmpPrepTheme";

export const SECONDS_PER_QUESTION = 90;
export const FREE_TEST_SIZE = 10;

// Local bank: seed source for the database and offline dev fallback
// (see scripts/seed-questions.mjs and lib/api.js). The former JSON-import
// feature was removed when questions moved server-side (ADR-006).
export function builtinQuestions() {
  return BUILTIN;
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function loadTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === "light" || t === "dark") return t;
  } catch {
    /* ignore */
  }
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
}
