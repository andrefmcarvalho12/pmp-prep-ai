// Seed the Supabase `questions` table from src/data/questions.json.
// The first question of each knowledge area (lowest array index) is marked
// is_free — giving the 10-question free pool, one per knowledge area.
//
// Usage:
//   SUPABASE_URL=https://<ref>.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
//   node scripts/seed-questions.mjs [--force]
//
// --force deletes existing questions first. Only safe pre-launch:
// attempt_answers rows reference questions and will block the delete.

import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const force = process.argv.includes("--force");
const supabase = createClient(url, key, { auth: { persistSession: false } });

// Same validation rules as src/lib/bank.js isValidQuestion().
function isValid(q) {
  return (
    q &&
    typeof q.question === "string" &&
    q.question.trim().length > 0 &&
    Array.isArray(q.options) &&
    q.options.length >= 2 &&
    q.options.length <= 6 &&
    q.options.every((o) => typeof o === "string") &&
    Number.isInteger(q.answer) &&
    q.answer >= 0 &&
    q.answer < q.options.length
  );
}

const here = dirname(fileURLToPath(import.meta.url));
const raw = JSON.parse(
  await readFile(join(here, "..", "src", "data", "questions.json"), "utf8")
);

const invalid = raw.filter((q) => !isValid(q));
if (invalid.length) {
  console.error(`${invalid.length} invalid question(s) in questions.json — aborting.`);
  process.exit(1);
}

// First question per knowledge area → free pool.
const seenKa = new Set();
const rows = raw.map((q) => {
  const ka = q.knowledgeArea ?? "General";
  const free = !seenKa.has(ka);
  seenKa.add(ka);
  return {
    question: q.question,
    options: q.options,
    answer: q.answer,
    explanation: q.explanation ?? "",
    knowledge_area: ka,
    process_group: q.processGroup ?? "",
    is_free: free,
    active: true
  };
});

const { count, error: countErr } = await supabase
  .from("questions")
  .select("*", { count: "exact", head: true });
if (countErr) {
  console.error("Count failed:", countErr.message);
  process.exit(1);
}

if (count > 0) {
  if (!force) {
    console.error(`questions table already has ${count} rows. Re-run with --force to replace.`);
    process.exit(1);
  }
  console.warn(`--force: deleting ${count} existing questions…`);
  const { error: delErr } = await supabase
    .from("questions")
    .delete()
    .not("id", "is", null);
  if (delErr) {
    console.error("Delete failed (attempt_answers may reference questions):", delErr.message);
    process.exit(1);
  }
}

const { error: insErr } = await supabase.from("questions").insert(rows);
if (insErr) {
  console.error("Insert failed:", insErr.message);
  process.exit(1);
}

const freeCount = rows.filter((r) => r.is_free).length;
console.log(
  `Seeded ${rows.length} questions (${freeCount} free — one per knowledge area: ${[...seenKa].join(", ")}).`
);
