// Queues one email to everyone who asked for it. Shows a count first; add --send to queue for real.
//   npm run campaign -- beta-invite --limit 80
//   npm run campaign -- we-are-open --send
import { pool } from "../lib/db";
const who: Record<string, string> = {
  "beta-invite": "confirmed_at is not null and beta_requested",
  "we-are-open": "confirmed_at is not null and wants_launch",
  "cup-reminder": "confirmed_at is not null and wants_cup",
};
const [name, ...flags] = process.argv.slice(2);
if (!who[name]) { console.error(`Pick one of: ${Object.keys(who).join(", ")}`); process.exit(1); }
const limit = flags.includes("--limit") ? Number(flags[flags.indexOf("--limit") + 1]) : 1_000_000;
if (!Number.isInteger(limit) || limit < 1) { console.error("--limit needs a whole number"); process.exit(1); }
const people = `select * from app.waitlist w where ${who[name]} and not exists (select 1 from app.outbox o where o.dedupe_key = '${name}:' || w.id) order by confirmed_at limit ${limit}`;
const n = Number((await pool.query(`select count(*) from (${people}) p`)).rows[0].count);
const daily = Number(process.env.EMAIL_DAILY_LIMIT ?? 300);
console.log(`${n} people would get "${name}". At ${daily} emails a day that takes ${Math.ceil(n / daily)} day(s).`);
if (flags.includes("--send")) {
  const r = await pool.query(`insert into app.outbox (entry_id, to_email, template, payload, dedupe_key, priority)
    select id, email, '${name}', jsonb_build_object('username', username, 'club', club_id), '${name}:' || id, 8 from (${people}) p on conflict (dedupe_key) do nothing`);
  console.log(`${r.rowCount} queued.`);
} else console.log("Nothing queued. Add --send when you're ready.");
await pool.end();
