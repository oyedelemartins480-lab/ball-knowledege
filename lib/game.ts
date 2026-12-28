import { randomBytes, randomInt } from "node:crypto";
import type pg from "pg";
import { pool, tx } from "./db";
import { type Player } from "./players";
import { isRoom, type Kind, points, questionsPerDay, questionsPerGame, ratingChanges, timing } from "./score";
import { addDays, lagosDay, lagosTime } from "./time";
import { settle, type Summary } from "./rewards";

// How a live room works without a game server
// -------------------------------------------
// When a room starts, the opening and closing time of all ten questions is written to its row.
// From then on the state of the room is just "what time is it?", so any server can answer any
// request and nothing breaks if one restarts. Phones ask again at each change they were told about.

export type Game = {
  id: string; code: string; kind: Kind; topic: string; status: "lobby" | "playing" | "finished" | "void"; host_id: string | null; parent_id: string | null; event_id: string | null;
  day: string | null; slot: Date | null; max_players: number; question_ids: string[]; orders: string[]; starts_at: Date | null; opens_at: Date[]; closes_at: Date[]; void_reason: string | null; created_at: Date; finished_at: Date | null;
};
type Seat = { game_id: string; player_id: string; slug: string; score: number; correct: number; total_ms: number; run: number; last_right: number; place: number | null; field: number | null; seen_at: Date; left_at: Date | null; removed: boolean; finished_at: Date | null; settled_at: Date | null; summary: Summary | null };
type Db = pg.Pool | pg.PoolClient;
export class Refused extends Error { constructor(message: string, public code = 409) { super(message); } }

// No 0, O, 1 or I: codes get read out loud across a hostel room.
const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newCode = (n = 5) => Array.from({ length: n }, () => letters[randomInt(letters.length)]).join("");
const newSlug = () => randomBytes(8).toString("base64url");
const columns = "g.*, g.day::text as day";
export const gameByCode = async (code: string, db: Db = pool, lock = false) =>
  (await db.query<Game>(`select ${columns} from app.games g where code = $1${lock ? " for update" : ""}`, [code.toUpperCase()])).rows[0] ?? null;
const seatOf = async (db: Db, game: string, player: string) => (await db.query<Seat>("select * from app.game_players where game_id = $1 and player_id = $2", [game, player])).rows[0] ?? null;

function shuffledOrder() {
  const o = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) { const j = randomInt(i + 1); [o[i], o[j]] = [o[j], o[i]]; }
  return o.join("");
}
const topicFilter = (topic: string) => topic === "mixed" ? { sql: "true", value: null } : topic.startsWith("club-") ? { sql: "q.club_id = $4", value: topic.slice(5) } : { sql: "q.category = $4", value: topic };

/** Easy first, hard last. Questions these players saw in the last 14 days come only when there is nothing newer. */
export async function pickQuestions(db: Db, topic: string, players: string[], total = questionsPerGame) {
  const mix = total === questionsPerDay ? { 1: 2, 2: 2, 3: 1 } : { 1: 3, 2: 4, 3: 3 };
  const f = topicFilter(topic);
  const rows = (await db.query<{ id: string; difficulty: 1 | 2 | 3 }>(
    `select q.id, q.difficulty from app.questions q
     left join lateral (select count(*) n from app.answers a where a.question_id = q.id and a.player_id = any($1::uuid[]) and a.opened_at > now() - interval '14 days') seen on true
     where q.status = 'live' and q.purpose = 'game' and (q.review_by is null or q.review_by > current_date)
       and not exists (select 1 from app.daily_sets d where d.day >= $2::date and q.id = any(d.question_ids)) and ${f.sql} and $3::int > 0
     order by seen.n, random() limit 400`, [players, lagosDay(), total, ...(f.value ? [f.value] : [])])).rows;
  const chosen: typeof rows = [];
  for (const level of [1, 2, 3] as const) chosen.push(...rows.filter((r) => r.difficulty === level).slice(0, mix[level]));
  for (const r of rows) { if (chosen.length >= total) break; if (!chosen.includes(r)) chosen.push(r); } // a small topic fills up from what it has
  if (chosen.length < total) throw new Refused("There aren't enough questions on this topic yet. Try the mixed bag.");
  return chosen.sort((a, b) => a.difficulty - b.difficulty).map((r) => r.id);
}

async function create(db: Db, g: { kind: Kind; topic: string; host?: string; parent?: string; event?: string | null; day?: string; slot?: Date; questions?: string[]; max?: number; startsAt?: Date; status?: "lobby" | "playing" }) {
  const qs = g.questions ?? [];
  for (let i = 0; ; i++) {
    const r = await db.query<Game>(
      `insert into app.games (code, kind, topic, host_id, parent_id, event_id, day, slot, question_ids, orders, max_players, starts_at, status)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) on conflict do nothing returning *, day::text as day`,
      [newCode(), g.kind, g.topic, g.host ?? null, g.parent ?? null, g.event ?? null, g.day ?? null, g.slot ?? null, qs, qs.map(shuffledOrder), g.max ?? 100, g.startsAt ?? null, g.status ?? "lobby"]);
    if (r.rows[0]) return r.rows[0];
    if (g.kind === "daily") return (await db.query<Game>(`select ${columns} from app.games g where kind = 'daily' and day = $1`, [g.day])).rows[0];
    if (i > 8) throw new Error("could not make a game code");
  }
}
async function sit(db: Db, game: string, player: string) {
  await db.query(`insert into app.game_players (game_id, player_id, slug) values ($1,$2,$3) on conflict (game_id, player_id) do update set seen_at = now(), left_at = null`, [game, player, newSlug()]);
}

// ---------------------------------------------------------------- rooms

export async function createRoom(p: Player, topic: string, max: number) {
  return tx(async (db) => {
    await pickQuestions(db, topic, [p.id]); // say no now, not when everyone has joined
    const g = await create(db, { kind: "private", topic, host: p.id, max });
    await sit(db, g.id, p.id);
    return g;
  });
}
const inRoom = "from app.game_players gp where gp.game_id = $1 and gp.left_at is null and not gp.removed";
export const quickRoom = 30;
const headcount = async (db: Db, id: string) => Number((await db.query(`select count(*) ${inRoom}`, [id])).rows[0].count);

export async function joinRoom(p: Player, code: string) {
  return tx(async (db) => {
    const g = await gameByCode(code, db, true);
    if (!g || !isRoom(g.kind)) throw new Refused("No room has that code. Check it with whoever sent it.", 404);
    const seat = await seatOf(db, g.id, p.id);
    if (seat?.removed) throw new Refused("The host removed you from this room.");
    if (seat) { await sit(db, g.id, p.id); return g; } // coming back is always fine
    if (g.status !== "lobby" || (g.starts_at && g.starts_at <= new Date())) throw new Refused("This game has already kicked off.");
    if ((await headcount(db, g.id)) >= g.max_players) throw new Refused("This room is full.");
    if (g.host_id && (await db.query("select 1 from app.blocks where player_id = $1 and blocked_id = $2", [g.host_id, p.id])).rowCount) throw new Refused("You can't join this room.");
    await sit(db, g.id, p.id);
    if (g.kind === "public" && !g.starts_at && (await headcount(db, g.id)) >= 2)
      await db.query("update app.games set starts_at = now() + make_interval(secs => $2) where id = $1", [g.id, timing.publicWait / 1000]);
    return g;
  });
}
/** Quick play: sit down in a waiting room, or open one. The lock means two people tapping together meet. */
export async function quickPlay(p: Player) {
  const code = await tx(async (db) => {
    await db.query("select pg_advisory_xact_lock(hashtext('bk quick play'))");
    const waiting = (await db.query<{ code: string }>(
      `select g.code from app.games g where g.kind = 'public' and g.status = 'lobby' and (g.starts_at is null or g.starts_at > now() + interval '2 seconds')
         and (select count(*) from app.game_players gp where gp.game_id = g.id and gp.left_at is null and gp.seen_at > now() - interval '15 seconds') between 1 and g.max_players - 1
         and not exists (select 1 from app.game_players gp where gp.game_id = g.id and (gp.player_id = $1 and gp.removed))
         and not exists (select 1 from app.game_players gp join app.blocks b on b.player_id = gp.player_id and b.blocked_id = $1 or b.blocked_id = gp.player_id and b.player_id = $1 where gp.game_id = g.id and gp.left_at is null)
       order by g.created_at limit 1`, [p.id])).rows[0];
    if (waiting) return waiting.code;
    await pickQuestions(db, "mixed", [p.id]);
    const g = await create(db, { kind: "public", topic: "mixed" });
    await sit(db, g.id, p.id);
    return g.code;
  });
  await joinRoom(p, code);
  return code;
}

export const showdownHours = [20, 22]; // 8pm and 10pm, every night
export type Slot = { at: Date; topic: string; event: { id: string; slug: string; name: string } | null; players: number };
/** The next kick-offs: every night at 8 and 10, plus any event times. */
export async function nextSlots(days = 2): Promise<Slot[]> {
  const today = lagosDay(), list = new Map<number, Slot>();
  for (let d = 0; d < days; d++) for (const h of showdownHours) { const at = lagosTime(addDays(today, d), h); list.set(+at, { at, topic: "mixed", event: null, players: 0 }); }
  const events = (await pool.query("select id, slug, name, topic, unnest(slots) at from app.events where slots[array_upper(slots,1)] > now()")).rows;
  for (const e of events) list.set(+e.at, { at: e.at, topic: e.topic, event: { id: e.id, slug: e.slug, name: e.name }, players: 0 });
  const counts = (await pool.query("select g.slot, count(*)::int n from app.games g join app.game_players gp on gp.game_id = g.id and gp.left_at is null where g.kind = 'showdown' and g.slot > now() - interval '1 minute' group by 1")).rows;
  for (const c of counts) { const s = list.get(+c.slot); if (s) s.players = c.n; }
  return [...list.values()].filter((s) => +s.at > Date.now()).sort((a, b) => +a.at - +b.at);
}
export const doorsOpen = 10 * 60000;
export async function joinShowdown(p: Player, at: Date) {
  const slot = (await nextSlots(2)).find((s) => +s.at === +at);
  if (!slot) throw new Refused("That Showdown has already kicked off. Pick the next one.");
  if (+slot.at - Date.now() > doorsOpen) throw new Refused("Doors open ten minutes before kick-off.");
  return tx(async (db) => {
    await db.query("select pg_advisory_xact_lock(hashtext('bk showdown'))");
    const mine = (await db.query<{ code: string }>("select g.code from app.games g join app.game_players gp on gp.game_id = g.id where g.kind = 'showdown' and g.slot = $1 and gp.player_id = $2", [at, p.id])).rows[0];
    let room = mine ?? (await db.query<{ code: string }>(
      `select g.code from app.games g where g.kind = 'showdown' and g.slot = $1 and g.status = 'lobby'
         and (select count(*) from app.game_players gp where gp.game_id = g.id and gp.left_at is null) < g.max_players order by g.created_at limit 1`, [at])).rows[0];
    if (!room) { await pickQuestions(db, slot.topic, [p.id]); room = await create(db, { kind: "showdown", topic: slot.topic, slot: at, startsAt: at, event: slot.event?.id }); }
    const g = (await gameByCode(room.code, db))!;
    await sit(db, g.id, p.id);
    return g.code;
  });
}

/** The host leaving passes the room to whoever has waited longest. */
export async function leaveRoom(p: Player, code: string) {
  await tx(async (db) => {
    const g = await gameByCode(code, db, true);
    if (!g) return;
    await db.query("update app.game_players set left_at = now() where game_id = $1 and player_id = $2 and finished_at is null", [g.id, p.id]);
    if (g.kind === "private" && g.host_id === p.id && g.status === "lobby") {
      const next = (await db.query(`select gp.player_id ${inRoom} order by gp.joined_at limit 1`, [g.id])).rows[0];
      await db.query(next ? "update app.games set host_id = $2 where id = $1" : "update app.games set status = 'void', void_reason = 'Everyone left', host_id = $2 where id = $1", [g.id, next?.player_id ?? null]);
    }
    if (g.kind === "public" && g.status === "lobby" && (await headcount(db, g.id)) < 2) await db.query("update app.games set starts_at = null where id = $1", [g.id]);
  });
}
export async function removePlayer(host: Player, code: string, name: string) {
  const g = await gameByCode(code);
  if (!g || g.host_id !== host.id || g.status !== "lobby") throw new Refused("Only the host can do that, before kick-off.", 403);
  await pool.query("update app.game_players gp set removed = true, left_at = now() from app.players p where p.id = gp.player_id and gp.game_id = $1 and p.name = $2 and p.id <> $3", [g.id, name, host.id]);
}
export async function startRoom(host: Player, code: string) {
  const g = await gameByCode(code);
  if (!g || g.host_id !== host.id || g.kind !== "private") throw new Refused("Only the host can start the game.", 403);
  if (g.status !== "lobby") return;
  if ((await headcount(pool, g.id)) < 2) throw new Refused("You need at least one more player.");
  await kickOff(g.id);
}

/** Writes the whole timetable once. Whoever asks first after the start time triggers it. */
async function kickOff(id: string) {
  await tx(async (db) => {
    const g = (await db.query<Game>(`select ${columns} from app.games g where id = $1 for update`, [id])).rows[0];
    if (!g || g.status !== "lobby") return;
    // People who closed the page while waiting shouldn't hold up everyone else.
    await db.query("update app.game_players set left_at = now() where game_id = $1 and left_at is null and seen_at < now() - interval '40 seconds'", [id]);
    const ids = (await db.query<{ player_id: string }>(`select gp.player_id ${inRoom}`, [id])).rows.map((r) => r.player_id);
    if (!ids.length || (g.kind === "public" && ids.length < 2)) { await db.query("update app.games set starts_at = null, status = case when $2 then 'void' else status end where id = $1", [id, !ids.length]); return; }
    const qs = await pickQuestions(db, g.topic, ids);
    const first = Date.now() + timing.countdown, step = timing.answer + timing.grace + timing.reveal;
    const opens = qs.map((_, i) => new Date(first + i * step)), closes = opens.map((o) => new Date(+o + timing.answer + timing.grace));
    await db.query("update app.games set status = 'playing', starts_at = $2, question_ids = $3, orders = $4, opens_at = $5, closes_at = $6 where id = $1", [id, new Date(), qs, qs.map(shuffledOrder), opens, closes]);
  });
}

type Shown = { n: number; total: number; text: string; options: string[] };
type StoredQuestion = { id: string; text: string; options: string[]; correct_option: number; fact: string | null; source_url: string };
const bank = new Map<string, { q: StoredQuestion; at: number }>(); // questions rarely change, and a room asks for the same one a hundred times
async function question(id: string, db: Db = pool) {
  const hit = bank.get(id);
  if (hit && Date.now() - hit.at < 300000) return hit.q;
  const q = (await db.query<StoredQuestion>("select id, text, options, correct_option, fact, source_url from app.questions where id = $1", [id])).rows[0];
  if (bank.size > 2000) bank.clear();
  bank.set(id, { q, at: Date.now() });
  return q;
}
const show = (q: StoredQuestion, g: Game, n: number): Shown => ({ n, total: g.question_ids.length, text: q.text, options: [...g.orders[n]].map((i) => q.options[Number(i)]) });
const answerSpot = (q: StoredQuestion, g: Game, n: number) => g.orders[n].indexOf(String(q.correct_option - 1));

export type Row = { place: number; name: string; club: string; score: number; me: boolean };
export type RoomState = {
  now: number; code: string; kind: Kind; topic: string; status: Game["status"]; phase: "lobby" | "countdown" | "question" | "reveal" | "finished" | "void";
  joined: boolean; removed: boolean; isHost: boolean; count: number; max: number; startsAt: number | null; players?: { name: string; club: string; host: boolean }[]; voidReason?: string | null;
  question?: Shown; opensAt?: number; endsAt?: number; myPick?: number | null; answered?: number;
  reveal?: { answer: number; fact: string | null; right: number; players: number; points: number; pick: number | null; bonus: boolean; top: Row[]; place: number | null; score: number };
  nextIn: number; // how long this phone should wait before asking again
  result?: Result | null;
};
const ranked = "select gp.player_id, gp.score, gp.total_ms, p.name, p.club_id, rank() over (order by gp.score desc, gp.total_ms)::int place from app.game_players gp join app.players p on p.id = gp.player_id where gp.game_id = $1 and not gp.removed";

export async function roomState(code: string, me: Player | null): Promise<RoomState | null> {
  let g = await gameByCode(code);
  if (!g || !isRoom(g.kind)) return null;
  if (g.status === "lobby" && g.starts_at && +g.starts_at <= Date.now()) { await kickOff(g.id); g = (await gameByCode(code))!; }
  const seat = me && await seatOf(pool, g.id, me.id);
  if (seat && !seat.removed && !seat.finished_at && (g.status === "lobby" || g.status === "playing")) await pool.query("update app.game_players set seen_at = now() where game_id = $1 and player_id = $2", [g.id, me!.id]);
  const now = Date.now(), joined = !!seat && !seat.removed && !(seat.left_at && g.status === "lobby");
  const base = { now, code: g.code, kind: g.kind, topic: g.topic, status: g.status, joined, removed: !!seat?.removed, isHost: !!me && g.host_id === me.id, count: await headcount(pool, g.id), max: g.max_players, startsAt: g.starts_at ? +g.starts_at : null };
  if (g.status === "void") return { ...base, phase: "void", voidReason: g.void_reason, nextIn: 0 };
  if (g.status === "lobby") {
    const players = (await pool.query(`select p.name, p.club_id club, p.id = $2 host from app.game_players gp join app.players p on p.id = gp.player_id where gp.game_id = $1 and gp.left_at is null and not gp.removed order by gp.joined_at limit 100`, [g.id, g.host_id])).rows;
    const wait = g.starts_at ? Math.max(200, Math.min(2500, +g.starts_at - now + 100)) : 2500;
    return { ...base, phase: "lobby", players, nextIn: wait };
  }
  const last = g.question_ids.length - 1;
  if (g.status === "playing" && now >= +g.closes_at[last] + timing.reveal) { await finishRoom(g.id); g = (await gameByCode(code))!; }
  if (g.status === "finished") return { ...base, status: "finished", phase: "finished", nextIn: 0, result: await result(g, me) };
  if (now < +g.opens_at[0] - timing.early) return { ...base, phase: "countdown", opensAt: +g.opens_at[0], nextIn: +g.opens_at[0] - timing.early - now };

  let n = g.opens_at.findLastIndex((o) => now >= +o - timing.early);
  const q = await question(g.question_ids[n]), opens = +g.opens_at[n], closes = +g.closes_at[n];
  const mine = me ? (await pool.query<{ pick: number | null; points: number; correct: boolean }>("select pick, points, correct from app.answers where game_id = $1 and player_id = $2 and n = $3", [g.id, me.id, n])).rows[0] : undefined;
  const pick = mine?.pick == null ? null : g.orders[n].indexOf(String(mine.pick));
  if (now < closes) {
    const answered = Number((await pool.query("select count(*) from app.answers where game_id = $1 and n = $2", [g.id, n])).rows[0].count);
    // Rooms that can finish a question early have to keep asking. Bigger ones run on the clock, so one question costs two requests.
    const soon = mine && base.count <= quickRoom ? (base.count <= 12 ? 1500 : 2500) : closes - now + 60;
    return { ...base, phase: "question", question: show(q, g, n), opensAt: opens, endsAt: Math.min(opens + timing.answer, closes), myPick: pick, answered, nextIn: Math.min(soon, closes - now + 60) };
  }
  const table = (await pool.query(ranked + " order by place, name", [g.id])).rows;
  const tally = (await pool.query("select count(*) filter (where correct)::int right from app.answers where game_id = $1 and n = $2", [g.id, n])).rows[0];
  const my = table.find((r) => r.player_id === me?.id);
  const until = n < last ? +g.opens_at[n + 1] - timing.early : closes + timing.reveal;
  return { ...base, phase: "reveal", question: show(q, g, n), nextIn: Math.max(100, until - now + 20),
    reveal: { answer: answerSpot(q, g, n), fact: q.fact, right: tally.right, players: base.count, points: mine?.points ?? 0, pick, bonus: !!mine?.correct && (seat?.run ?? 0) >= 3,
      top: table.slice(0, 5).map((r) => ({ place: r.place, name: r.name, club: r.club_id, score: r.score, me: r.player_id === me?.id })), place: my?.place ?? null, score: my?.score ?? 0 } };
}

export async function answerRoom(p: Player, code: string, n: number, pick: number) {
  const at = Date.now(); // measured here, so a fast phone or a hacked page can't fake speed
  return tx(async (db) => {
    const g = await gameByCode(code, db);
    if (!g || g.status !== "playing" || !g.opens_at[n]) throw new Refused("That question is closed.");
    const seat = await seatOf(db, g.id, p.id);
    if (!seat || seat.removed) throw new Refused("You're not in this room.", 403);
    if (at < +g.opens_at[n]) throw new Refused("Too early.");
    if (at > +g.closes_at[n]) throw new Refused("Time was up.");
    const q = await question(g.question_ids[n], db), stored = Number(g.orders[n][pick]), correct = stored === q.correct_option - 1;
    const ms = Math.min(at - +g.opens_at[n], timing.answer), run = correct ? (seat.last_right === n - 1 ? seat.run + 1 : 1) : 0, won = points(correct, ms, run);
    const saved = await db.query("insert into app.answers (game_id, player_id, n, question_id, opened_at, answered_at, pick, correct, ms, points) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict do nothing",
      [g.id, p.id, n, q.id, g.opens_at[n], new Date(at), stored, correct, ms, won]);
    if (!saved.rowCount) return { ok: true }; // a double tap keeps the first answer
    await db.query("update app.game_players set score = score + $3, correct = correct + $4, total_ms = total_ms + $5, run = $6, last_right = case when $4 = 1 then $7 else last_right end, seen_at = now(), left_at = null where game_id = $1 and player_id = $2",
      [g.id, p.id, won, correct ? 1 : 0, ms, run, n]);
    return { ok: true, check: g.id };
  }).then(async (r) => { if ("check" in r && r.check) await closeEarly(r.check, n); return { ok: true }; });
}
/** In a room of up to 30, when everyone still in it has answered, there is no reason to sit out the clock. */
async function closeEarly(id: string, n: number) {
  if ((await headcount(pool, id)) > quickRoom) return; // phones in a bigger room are asleep until the clock runs out
  await tx(async (db) => {
    const g = (await db.query<Game>("select * from app.games where id = $1 for update", [id])).rows[0];
    const spare = +g.closes_at[n] - Date.now() - 400; // a moment for the last tap to land
    if (g.status !== "playing" || spare < 700) return;
    // "Still in" means their phone fetched this question.
    const left = Number((await db.query(
      `select count(*) ${inRoom}
         and not exists (select 1 from app.answers a where a.game_id = $1 and a.player_id = gp.player_id and a.n = $2)
         and gp.seen_at > $3`, [id, n, new Date(+g.opens_at[n] - 2 * timing.early)])).rows[0].count);
    if (left > 0) return;
    const pull = (t: Date) => new Date(+t - spare);
    await db.query("update app.games set closes_at = $2, opens_at = $3 where id = $1", [id, g.closes_at.map((t, i) => (i >= n ? pull(t) : t)), g.opens_at.map((t, i) => (i > n ? pull(t) : t))]);
  });
}

/** Places and ratings for everyone, in one step. Each player's rewards are paid when they next look. */
export async function finishRoom(id: string) {
  await tx(async (db) => {
    const g = (await db.query<Game>(`select ${columns} from app.games g where id = $1 for update`, [id])).rows[0];
    if (!g || g.status !== "playing") return;
    const played = "exists (select 1 from app.answers a where a.game_id = gp.game_id and a.player_id = gp.player_id)";
    const rows = (await db.query<{ player_id: string; place: number; rating: number; rated_games: number }>(
      `select gp.player_id, p.rating, p.rated_games, rank() over (order by gp.score desc, gp.total_ms)::int place
       from app.game_players gp join app.players p on p.id = gp.player_id where gp.game_id = $1 and not gp.removed and ${played}`, [id])).rows;
    const half = (await db.query<{ player_id: string; place: number }>("select player_id, rank() over (order by sum(points) desc)::int place from app.answers where game_id = $1 and n < 5 group by 1", [id])).rows;
    const changes = g.kind === "private" ? new Map<string, number>() : ratingChanges(rows.map((r) => ({ id: r.player_id, rating: r.rating, games: r.rated_games, place: r.place })));
    const ids = rows.map((r) => r.player_id);
    await db.query(
      `update app.game_players gp set place = v.place, field = $2, half_place = v.half, rating_change = v.change, finished_at = now()
       from unnest($3::uuid[], $4::int[], $5::int[], $6::int[]) v(id, place, half, change) where gp.game_id = $1 and gp.player_id = v.id`,
      [id, rows.length, ids, rows.map((r) => r.place), ids.map((i) => half.find((h) => h.player_id === i)?.place ?? rows.length), ids.map((i) => changes.get(i) ?? null)]);
    if (changes.size > 1) await db.query("update app.players p set rating = greatest(100, p.rating + v.change), rated_games = p.rated_games + 1 from unnest($1::uuid[], $2::int[]) v(id, change) where p.id = v.id", [ids, ids.map((i) => changes.get(i) ?? 0)]);
    await db.query("update app.games set status = 'finished', finished_at = now() where id = $1", [id]);
  });
}
/** Rooms where everyone closed the page still need an ending. */
export async function sweepRooms() {
  const rows = (await pool.query<{ id: string }>("select id from app.games where status = 'playing' and kind in ('private','public','showdown') and closes_at[array_upper(closes_at,1)] < now() - interval '30 seconds' limit 50")).rows;
  for (const r of rows) await finishRoom(r.id);
  await pool.query("update app.games set status = 'void', void_reason = 'Nobody started it' where status = 'lobby' and created_at < now() - interval '3 hours'");
}

// ---------------------------------------------------------------- daily, solo and challenges: each player on their own clock

export async function dailyGame() {
  const day = lagosDay();
  const old = (await pool.query<Game>(`select ${columns} from app.games g where kind = 'daily' and day = $1`, [day])).rows[0];
  if (old) return old;
  return tx(async (db) => { await db.query("select pg_advisory_xact_lock(hashtext('bk daily'))"); return create(db, { kind: "daily", topic: "mixed", day, questions: await dailySet(db, day), status: "playing" }); });
}
/** The five questions for a day. Staff can plan them; otherwise they are drawn from ones not used in the last 60 days. */
export async function dailySet(db: Db, day: string) {
  const planned = (await db.query<{ question_ids: string[] }>("select question_ids from app.daily_sets where day = $1", [day])).rows[0];
  if (planned) return planned.question_ids;
  const rows = (await db.query<{ id: string; difficulty: number }>(
    `select q.id, q.difficulty from app.questions q where q.status = 'live' and q.purpose = 'game' and (q.review_by is null or q.review_by > $1::date)
     order by exists (select 1 from app.daily_sets d where d.day > $1::date - 60 and q.id = any(d.question_ids)), random() limit 300`, [day])).rows;
  const chosen = [1, 1, 2, 2, 3].reduce<typeof rows>((got, level) => { const r = rows.find((x) => x.difficulty === level && !got.includes(x)); return r ? [...got, r] : got; }, []);
  if (chosen.length < questionsPerDay) throw new Refused("Today's questions aren't ready yet.", 503);
  const ids = chosen.map((r) => r.id);
  await db.query("insert into app.daily_sets (day, question_ids) values ($1,$2) on conflict do nothing", [day, ids]);
  return (await db.query<{ question_ids: string[] }>("select question_ids from app.daily_sets where day = $1", [day])).rows[0].question_ids;
}
export async function startDaily(p: Player) { const g = await dailyGame(); await sit(pool, g.id, p.id); return g.code; }
export async function startSolo(p: Player, topic: string) {
  return tx(async (db) => { const g = await create(db, { kind: "solo", topic, host: p.id, questions: await pickQuestions(db, topic, [p.id]), status: "playing", max: 1 }); await sit(db, g.id, p.id); return g.code; });
}
/** "I got 8 out of 10. Think you know more?" The friend plays the same questions. */
export async function challengeFrom(p: Player, code: string) {
  return tx(async (db) => {
    const g = await gameByCode(code, db, true), seat = g && await seatOf(db, g.id, p.id);
    if (!g || !seat?.finished_at) throw new Refused("Finish the game first, then challenge a friend.");
    if (g.kind === "daily") throw new Refused("Everyone gets the same daily questions, so just send your result.");
    const root = g.kind === "challenge" ? g.parent_id : g.id;
    const old = (await db.query<{ code: string }>("select code from app.games where kind = 'challenge' and parent_id = $1 and host_id = $2", [root, p.id])).rows[0];
    if (old) return old.code;
    const c = await create(db, { kind: "challenge", topic: g.topic, host: p.id, parent: root ?? undefined, questions: g.question_ids, status: "playing" });
    await db.query("update app.games set orders = $2 where id = $1", [c.id, g.orders]); // same questions, same order
    // The challenger's own result sits at the top of the table to beat. It was already paid, so it earns nothing twice.
    await db.query("insert into app.game_players (game_id, player_id, slug, score, correct, total_ms, finished_at, settled_at) values ($1,$2,$3,$4,$5,$6,now(),now())", [c.id, p.id, newSlug(), seat.score, seat.correct, seat.total_ms]);
    return c.code;
  });
}
export async function joinChallenge(p: Player, code: string) {
  const g = await gameByCode(code);
  if (!g || g.kind !== "challenge" || g.status !== "playing") throw new Refused("This challenge is gone. Play today's questions instead.", 404);
  const seen = await pool.query("select 1 from app.answers where player_id = $1 and question_id = any($2::uuid[]) and game_id <> $3 limit 1", [p.id, g.question_ids, g.id]);
  if (seen.rowCount && !(await seatOf(pool, g.id, p.id)) && (await pool.query("select 1 from app.game_players where player_id = $1 and game_id = $2", [p.id, g.parent_id])).rowCount) throw new Refused("You've already played these questions.");
  await sit(pool, g.id, p.id);
  return g.code;
}

export type SoloState = { code: string; kind: Kind; topic: string; done: boolean; question?: Shown & { left: number }; score: number; marks: (boolean | null)[]; result?: Result | null };
type Answer = { n: number; opened_at: Date; answered_at: Date | null; correct: boolean; pick: number | null; points: number; ms: number | null; question_id: string };
/** Opens the next question, which starts its clock. Asking twice returns the same question with less time on it. */
export async function soloNext(p: Player, code: string): Promise<SoloState> {
  const g = await gameByCode(code);
  if (!g || isRoom(g.kind)) throw new Refused("We can't find that game.", 404);
  const seat = await seatOf(pool, g.id, p.id);
  if (!seat) throw new Refused("Start the game first.", 403);
  if (g.status === "void") throw new Refused(g.void_reason ?? "This game was cancelled.");
  const answers = (await pool.query<Answer>("select * from app.answers where game_id = $1 and player_id = $2 order by n", [g.id, p.id])).rows;
  const marks = answers.map((a) => (a.answered_at ? a.correct : null)), head = { code: g.code, kind: g.kind, topic: g.topic, score: seat.score };
  const live = answers.at(-1), age = live ? Date.now() - +live.opened_at : 0;
  const open = live && !live.answered_at && age < timing.answer ? live : null;
  const n = open ? open.n : answers.length;
  if (seat.finished_at || n >= g.question_ids.length) {
    if (!seat.finished_at) await pool.query("update app.game_players set finished_at = now() where game_id = $1 and player_id = $2 and finished_at is null", [g.id, p.id]);
    return { ...head, done: true, marks, result: await result(g, p) };
  }
  let left: number = timing.answer;
  if (open) left -= age;
  else {
    const made = await pool.query("insert into app.answers (game_id, player_id, n, question_id, opened_at) values ($1,$2,$3,$4,$5) on conflict do nothing", [g.id, p.id, n, g.question_ids[n], new Date()]);
    if (!made.rowCount) return soloNext(p, code); // two tabs asked at once
  }
  return { ...head, done: false, marks: open ? marks.slice(0, -1) : marks, question: { ...show(await question(g.question_ids[n]), g, n), left } };
}
export async function soloAnswer(p: Player, code: string, n: number, pick: number | null) {
  const at = Date.now();
  return tx(async (db) => {
    const g = await gameByCode(code, db);
    if (!g || isRoom(g.kind) || !g.question_ids[n]) throw new Refused("We can't find that game.", 404);
    const a = (await db.query<Answer>("select * from app.answers where game_id = $1 and player_id = $2 and n = $3 for update", [g.id, p.id, n])).rows[0];
    const seat = await seatOf(db, g.id, p.id);
    if (!a || !seat) throw new Refused("That question isn't open.");
    const q = await question(g.question_ids[n], db), told = { answer: answerSpot(q, g, n), fact: q.fact };
    if (a.answered_at) return { ...told, points: a.points, correct: a.correct, late: false, score: seat.score };
    const ms = at - +a.opened_at, late = pick === null || ms > timing.answer + timing.grace;
    if (pick === null && ms < timing.answer - 500) throw new Refused("There's still time on the clock."); // otherwise a page could peek at the answer
    const stored = pick === null ? null : Number(g.orders[n][pick]), correct = !late && stored === q.correct_option - 1;
    const run = correct ? (seat.last_right === n - 1 ? seat.run + 1 : 1) : 0, won = points(correct, Math.min(ms, timing.answer), run);
    // Running out of time is stored as an answer with no pick, so it can't be tried again.
    await db.query("update app.answers set answered_at = $4, pick = $5, correct = $6, ms = $7, points = $8 where game_id = $1 and player_id = $2 and n = $3", [g.id, p.id, n, new Date(at), late ? null : stored, correct, Math.min(ms, timing.answer), won]);
    await db.query("update app.game_players set score = score + $3, correct = correct + $4, total_ms = total_ms + $5, run = $6, last_right = case when $4 = 1 then $7 else last_right end, seen_at = now(), finished_at = case when $8 then now() end where game_id = $1 and player_id = $2",
      [g.id, p.id, won, correct ? 1 : 0, Math.min(ms, timing.answer), run, n, n === g.question_ids.length - 1]);
    return { ...told, points: won, correct, late, score: seat.score + won };
  });
}

// ---------------------------------------------------------------- results

export type Result = {
  code: string; slug: string; kind: Kind; topic: string; score: number; correct: number; total: number; marks: (boolean | null)[]; place: number | null; field: number | null;
  table: Row[]; summary: Summary; played: boolean; highlight: string;
};
export async function result(g: Game, me: Player | null): Promise<Result | null> {
  const top: Row[] = g.kind === "solo" || g.kind === "daily" ? [] : (await pool.query(`${ranked} and gp.finished_at is not null order by place, name limit 100`, [g.id])).rows
    .map((r) => ({ place: r.place, name: r.name, club: r.club_id, score: r.score, me: r.player_id === me?.id }));
  const seat = me && await seatOf(pool, g.id, me.id);
  if (!seat || seat.removed) return top.length ? { code: g.code, slug: "", kind: g.kind, topic: g.topic, score: 0, correct: 0, total: g.question_ids.length, marks: [], place: null, field: top.length, table: top, played: false, highlight: "", summary: { xp: 0 } } : null;
  const answers = (await pool.query<Answer>("select n, correct, answered_at, pick, ms, points from app.answers where game_id = $1 and player_id = $2 order by n", [g.id, me!.id])).rows;
  const marks = g.question_ids.map((_, n) => { const a = answers.find((x) => x.n === n); return !a || a.pick === null ? null : a.correct; });
  const summary = seat.finished_at ? await settle(g.id, me!.id) : { xp: 0 };
  const paid = await seatOf(pool, g.id, me!.id);
  let place = isRoom(g.kind) ? paid!.place : top.find((r) => r.me)?.place ?? null, field = isRoom(g.kind) ? paid!.field : top.length;
  if (g.kind === "daily") {
    const r = (await pool.query("select count(*)::int field, (count(*) filter (where score > $2))::int above from app.game_players where game_id = $1 and finished_at is not null", [g.id, seat.score])).rows[0];
    place = r.above + 1; field = r.field;
  }
  return { code: g.code, slug: seat.slug, kind: g.kind, topic: g.topic, score: seat.score, correct: seat.correct, total: g.question_ids.length, marks, place, field, table: top, summary, played: answers.length > 0, highlight: highlight(answers, paid!) };
}
/** Something true and good about this game, even after a loss. */
function highlight(answers: Answer[], seat: Seat) {
  const right = answers.filter((a) => a.correct), fastest = Math.min(...right.map((a) => a.ms ?? 1e9));
  let run = 0, best = 0;
  for (const a of answers) { run = a.correct ? run + 1 : 0; best = Math.max(best, run); }
  if (right.length && right.length === answers.length && right.length >= 5) return "Not one wrong answer.";
  if (seat.place === 1 && (seat.field ?? 0) > 1) return `You beat ${seat.field! - 1} ${seat.field === 2 ? "player" : "players"}.`;
  if (best >= 4) return `${best} right in a row.`;
  if (fastest < 3000) return `Your fastest right answer took ${(fastest / 1000).toFixed(1)} seconds.`;
  if (answers.at(-1)?.correct) return "You got the hardest one, at the end.";
  if (right.length) return `${right.length} right. That's ${right.length} towards your degree.`;
  return "Everybody has one of these. Run it back.";
}
export async function review(code: string, me: Player) {
  const g = await gameByCode(code), seat = g && await seatOf(pool, g.id, me.id);
  if (!g || !seat?.finished_at) return null;
  const answers = (await pool.query<Answer>("select * from app.answers where game_id = $1 and player_id = $2", [g.id, me.id])).rows;
  const items = await Promise.all(g.question_ids.map(async (id, n) => {
    const q = await question(id), a = answers.find((x) => x.n === n);
    return { id, text: q.text, right: q.options[q.correct_option - 1], mine: a?.pick == null ? null : q.options[a.pick], correct: !!a?.correct, points: a?.points ?? 0, ms: a?.ms ?? null, fact: q.fact, source: q.source_url };
  }));
  return { game: g, seat, items };
}
