import { pool, tx } from "./db";
import { dailySet, Refused } from "./game";
import { notify } from "./players";
import { usernameAllowed, usernamePattern } from "./rules";
import { addDays, clock, dayName, lagosDay, zone } from "./time";
export const log = (action: string, target = "", note = "") => pool.query("insert into app.staff_log (action, target, note) values ($1,$2,$3)", [action, target.slice(0, 200), note.slice(0, 500)]);

export type NewQuestion = { text?: unknown; options?: unknown; correct_option?: unknown; category?: unknown; club?: unknown; difficulty?: unknown; source_url?: unknown; time_sensitive?: unknown; review_by?: unknown; fact?: unknown; batch?: unknown; purpose?: unknown };
/** Adds questions as drafts. Repeats and broken ones are counted, never half-saved. */
export async function importQuestions(rows: NewQuestion[]) {
  let added = 0, repeated = 0; const bad: string[] = [];
  for (const [i, q] of rows.entries()) {
    const options = Array.isArray(q.options) ? q.options.map((o) => String(o).trim()) : [];
    if (options.length !== 4 || new Set(options.map((o) => o.toLowerCase())).size !== 4) { bad.push(`Question ${i + 1} needs four different options.`); continue; }
    try {
      const r = await pool.query(`insert into app.questions (text, options, correct_option, category, club_id, difficulty, source_url, time_sensitive, review_by, purpose, fact, batch) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) on conflict do nothing`,
        [q.text, options, q.correct_option, q.category, q.club ?? null, q.difficulty, q.source_url, q.time_sensitive ?? false, q.review_by ?? null, q.purpose === "signup" ? "signup" : "game", q.fact ?? null, q.batch ?? null]);
      if (r.rowCount) added++; else repeated++;
    } catch (e) { bad.push(`Question ${i + 1}: ${(e as Error).message.slice(0, 120)}`); }
  }
  return { added, repeated, bad };
}
const lists: Record<string, string> = {
  "beta-invite": "confirmed_at is not null and beta_requested and not beta_invited", "we-are-open": "confirmed_at is not null and wants_launch", "cup-reminder": "confirmed_at is not null and wants_cup",
};
/** Queues one email to everyone who asked for it. Nobody gets the same one twice. */
export async function campaign(name: string, limit: number, eventSlug?: string) {
  if (!lists[name]) throw new Refused("Pick an email.", 400);
  let extra: Record<string, string> = {}, key = name;
  if (name === "cup-reminder") {
    const e = (await pool.query<{ name: string; at: Date }>("select name, (select min(s) from unnest(slots) s where s > now()) at from app.events where slug = $1", [eventSlug ?? ""])).rows[0];
    if (!e?.at) throw new Refused("Pick an event that hasn't finished.", 400);
    extra = { event: e.name, date: e.at.toLocaleDateString("en-GB", { timeZone: zone, day: "numeric", month: "numeric" }), time: clock(e.at) }; key = `cup:${eventSlug}`;
  }
  return tx(async (db) => {
    const people = (await db.query<{ id: string }>(`select id from app.accounts a where ${lists[name]} and not exists (select 1 from app.outbox o where o.dedupe_key = $1 || ':' || a.id) order by confirmed_at limit $2`, [key, limit])).rows.map((r) => r.id);
    if (name === "beta-invite") await db.query("update app.accounts set beta_invited = true where id = any($1::uuid[])", [people]);
    return (await db.query("insert into app.outbox (entry_id, to_email, template, payload, dedupe_key, priority) select id, email, $2, jsonb_build_object('username', username, 'club', club_id) || $3::jsonb, $4 || ':' || id, 8 from app.accounts where id = any($1::uuid[]) on conflict (dedupe_key) do nothing", [people, name, extra, key])).rowCount ?? 0;
  });
}
export async function suspend(name: string, days: number, why: string) {
  const r = await pool.query("update app.players set suspended_until = case when $2 = 0 then null else now() + make_interval(days => $2) end, suspended_why = nullif($3,'') where lower(name) = lower($1) and not guest returning id", [name, days, why]);
  if (!r.rowCount) throw new Refused("We can't find that player.", 404);
  await pool.query("update app.player_reports set resolved_at = now() where player_id = $1 and resolved_at is null", [r.rows[0].id]);
}
export async function renamePlayer(name: string, to: string) {
  if (!usernamePattern.test(to) || !usernameAllowed(to)) throw new Refused("Use 3 to 12 letters or numbers, and nothing reserved.", 400);
  await tx(async (db) => {
    const p = (await db.query("select id from app.players where lower(name) = lower($1) and not guest", [name])).rows[0];
    if (!p) throw new Refused("We can't find that player.", 404);
    try { await db.query("update app.accounts set username = $2 where id = $1", [p.id, to]); } catch (e) { if ((e as { code?: string }).code === "23505") throw new Refused("Someone already has that name."); throw e; }
    await db.query("update app.players set name = $2 where id = $1", [p.id, to]);
    await notify(db, p.id, `Your name broke our rules, so we changed it to ${to}. You can pick another in Settings.`, "/settings");
  });
}
export async function voidGame(code: string, reason: string) {
  const r = await pool.query("update app.games set status = 'void', void_reason = $2 where code = $1 and status in ('lobby','playing') and kind in ('private','public','showdown')", [code.toUpperCase(), reason]);
  if (!r.rowCount) throw new Refused("That room isn't running.", 404);
}
export async function planDays(count: number) {
  const out: { day: string; label: string; ids: string[] }[] = [];
  for (let i = 0; i < count; i++) { const day = addDays(lagosDay(), i); out.push({ day, label: i === 0 ? "Today" : dayName(new Date(day + "T12:00:00Z")), ids: await dailySet(pool, day) }); }
  return out;
}
/** Swaps one planned question. Today's set is locked: people may already have played it. */
export async function swapDaily(day: string, n: number) {
  if (day <= lagosDay()) throw new Refused("Today's questions are already out.");
  await tx(async (db) => {
    const set = (await db.query<{ question_ids: string[] }>("select question_ids from app.daily_sets where day = $1 for update", [day])).rows[0];
    if (!set?.question_ids[n]) throw new Refused("That day isn't planned yet.", 404);
    const fresh = (await db.query("select id from app.questions q where status = 'live' and purpose = 'game' and difficulty = (select difficulty from app.questions where id = $1) and not exists (select 1 from app.daily_sets d where d.day > $2::date - 60 and q.id = any(d.question_ids)) and (review_by is null or review_by > $2::date) order by random() limit 1", [set.question_ids[n], day])).rows[0];
    if (!fresh) throw new Refused("There's no unused question of that difficulty.");
    set.question_ids[n] = fresh.id;
    await db.query("update app.daily_sets set question_ids = $2 where day = $1", [day, set.question_ids]);
  });
}
/** The numbers that decide whether this is worth carrying on with. */
export async function metrics() {
  return (await pool.query(`with firsts as (select player_id, min(day) d0 from app.player_days where games > 0 group by 1),
     back as (select f.player_id, f.d0, exists (select 1 from app.player_days x where x.player_id = f.player_id and x.games > 0 and x.day = f.d0 + 1) d1, exists (select 1 from app.player_days x where x.player_id = f.player_id and x.games > 0 and x.day = f.d0 + 7) d7 from firsts f)
     select (select count(*)::int from app.players where not guest) accounts, (select count(*)::int from app.players where guest) guests,
      (select count(*)::int from app.player_days where day = $1 and games > 0) today, (select count(distinct player_id)::int from app.player_days where day > $1::date - 7 and games > 0) week,
      (select round(avg(games),1)::float from app.player_days where day > $1::date - 7 and games > 0) games_each,
      (select round(100.0 * count(*) filter (where d1) / nullif(count(*),0))::int from back where d0 < $1::date - 1) day1, (select round(100.0 * count(*) filter (where d7) / nullif(count(*),0))::int from back where d0 < $1::date - 7) day7,
      (select round(100.0 * (select count(*) from app.shares where created_at > now() - interval '7 days') / nullif((select count(*) from app.game_players where finished_at > now() - interval '7 days'),0))::int) shared,
      (select round(1000.0 * (select count(*) from app.question_reports where created_at > now() - interval '7 days') / nullif((select count(*) from app.answers where opened_at > now() - interval '7 days'),0),1)::float) reports`, [lagosDay()])).rows[0];
}
