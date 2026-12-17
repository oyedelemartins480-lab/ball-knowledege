// npm run questions:import -- drafts.json            for real games
// npm run questions:import -- drafts.json --signup   for the landing page quiz
// Adds questions as drafts. A person still has to check each one before it goes live.
import { readFile } from "node:fs/promises";
import pg from "pg";
import { connection } from "../lib/connection.mjs";
const file = process.argv[2];
const purpose = process.argv.includes("--signup") ? "signup" : "game";
if (!file || !process.env.DATABASE_URL) { console.error("Usage: DATABASE_URL=... npm run questions:import -- drafts.json"); process.exit(1); }
const rows = JSON.parse(await readFile(file, "utf8"));
const db = new pg.Client(connection());
await db.connect();
let added = 0, repeated = 0; const bad = [];
for (const [i, q] of rows.entries()) {
  const opts = (q.options ?? []).map((o) => String(o).trim());
  if (new Set(opts.map((o) => o.toLowerCase())).size !== 4) { bad.push(`#${i + 1}: needs 4 different options`); continue; }
  try {
    const r = await db.query(
      `insert into app.questions (text, options, correct_option, category, club_id, difficulty, source_url, time_sensitive, review_by, purpose, fact)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict do nothing`,
      [q.text, opts, q.correct_option, q.category, q.club ?? null, q.difficulty, q.source_url, q.time_sensitive ?? false, q.review_by ?? null, purpose, q.fact ?? null]);
    if (r.rowCount) added++; else repeated++;
  } catch (e) { bad.push(`#${i + 1}: ${e.message}`); }
}
await db.end();
console.log(`${added} added as drafts, ${repeated} already in the bank, ${bad.length} rejected`);
bad.forEach((b) => console.log("  " + b));
