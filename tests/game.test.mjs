// Plays the whole game against a running site and a throwaway database: rooms, daily, solo,
// challenges, rewards, tables, squads and staff tools. It moves the clock by editing the timetable.
import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { createServer } from "node:http";
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
const base = process.env.TEST_URL ?? "http://localhost:3000", url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error("Tests only run against a local database.");
const db = new pg.Client({ connectionString: url }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const one = async (sql, args) => (await db.query(sql, args)).rows[0];
let staff;
async function call(path, body, { cookie, method = "POST", origin = base, ip = "9.9.9.9" } = {}) {
  const r = await fetch(base + path, { method, redirect: "manual", headers: { "Content-Type": "application/json", "x-forwarded-for": ip, origin, ...(cookie && { cookie }) }, ...(method !== "GET" && { body: JSON.stringify(body ?? {}) }) });
  return { status: r.status, cookie: r.headers.get("set-cookie")?.split(";")[0], data: await r.json().catch(() => ({})) };
}
class P { // one player with their own phone
  constructor(name) { this.name = name; }
  async do(body) { const r = await call("/api/play", body, { cookie: this.cookie }); if (r.cookie?.startsWith("bk_session")) this.cookie = r.cookie; return r; }
  me(body) { return call("/api/player", body, { cookie: this.cookie }); }
  async room(code) { return (await call(`/api/room/${code}`, null, { cookie: this.cookie, method: "GET" })).data; }
  async page(path) { return (await fetch(base + path, { headers: { cookie: this.cookie ?? "" } })).text(); }
  async id() { return (await one("select player_id id from app.game_players order by joined_at desc limit 1")).id; }
}
/** A named, confirmed player, made straight in the database. The sign-up itself is tested in flow.test.mjs. */
async function named(name, club = "arsenal") {
  const p = new P(name); await p.do({ do: "daily" }); // makes a guest and a cookie
  const guest = await one("select id from app.players where guest order by created_at desc limit 1"); p.playerId = guest.id;
  await db.query("insert into app.accounts (id, email, email_key, username, club_id, confirmed_at) values ($1,$2,$2,$3,$4,now())", [guest.id, `${name.toLowerCase()}@x.com`, name, club]);
  await db.query("update app.players set guest = false, name = $2, club_id = $3, under_18 = false where id = $1", [guest.id, name, club]);
  await db.query("delete from app.game_players where player_id = $1", [guest.id]);
  return p;
}
const shift = (code, ms) => db.query("update app.games set opens_at = (select array_agg(t - make_interval(secs => $2) order by i) from unnest(opens_at) with ordinality x(t,i)), closes_at = (select array_agg(t - make_interval(secs => $2) order by i) from unnest(closes_at) with ordinality x(t,i)) where code = $1", [code, ms / 1000]);
/** Moves a room so question n opened "ago" milliseconds ago. */
async function openAt(code, n, ago = 100) { const g = await one("select opens_at[$2] t from app.games where code = $1", [code, n + 1]); await shift(code, +g.t - Date.now() + ago); }
async function closeAt(code, n, ago = 100) { const g = await one("select closes_at[$2] t from app.games where code = $1", [code, n + 1]); await shift(code, +g.t - Date.now() + ago); }
async function key(code, n) { const g = await one("select question_ids[$2] q, orders[$2] o from app.games where code = $1", [code, n + 1]); const q = await one("select correct_option c from app.questions where id = $1", [g.q]); return g.o.indexOf(String(q.c - 1)); }

before(async () => {
  await db.connect();
  await db.query("truncate app.accounts, app.players, app.games, app.outbox, app.rate_limits, app.questions, app.daily_sets, app.leagues, app.events, app.squads, app.staff_log, app.messages cascade");
  await db.query("update app.settings set value = 'yes' where key = 'open'");
  const cats = ["premier-league", "champions-league", "europe", "africa", "world-cup", "legends", "transfers", "naija-culture"];
  for (let i = 0; i < 160; i++) await db.query("insert into app.questions (text, options, correct_option, category, club_id, difficulty, source_url, status, reviewed_by, reviewed_at, fact) values ($1,$2,$3,$4,$5,$6,'https://example.com','live','Test',now(),'A fact.')",
    [`Test question number ${i}?`, [`Right ${i}`, `B${i}`, `C${i}`, `D${i}`].map((x, k, a) => a[(k + i) % 4]), ((4 - (i % 4)) % 4) + 1, cats[i % 8], i % 8 === 0 ? "arsenal" : null, (Math.floor(i / 8) % 3) + 1]);
  staff = (await call("/api/admin/login", { password: process.env.ADMIN_PASSWORD })).cookie;
});
after(() => db.end());

test("before we open, only staff and invited testers can play", async () => {
  await db.query("update app.settings set value = 'no' where key = 'open'");
  assert.equal((await new P().do({ do: "daily" })).status, 503);
  assert.match(await new P().page("/home"), /gates aren(&#x27;|')t open/);
  assert.equal((await call("/api/play", { do: "daily" }, { cookie: staff })).status, 200);
  await db.query("update app.settings set value = 'yes' where key = 'open'"); await db.query("truncate app.players cascade");
});
test("the daily: a guest plays with no sign-up, one try, and the answer never comes early", async () => {
  const a = new P(), b = new P(), code = (await a.do({ do: "daily" })).data.code;
  assert.ok(a.cookie, "a guest gets a cookie"); assert.equal((await b.do({ do: "daily" })).data.code, code, "everyone shares one game");
  let r = await a.do({ do: "next", code });
  assert.equal(r.data.question.options.length, 4); assert.ok(!/answer|correct_option|fact/.test(JSON.stringify(r.data)), "no answer in the question");
  assert.equal((await a.do({ do: "answer", code, n: 0, pick: null })).status, 409, "you can't skip early to peek");
  assert.equal((await a.do({ do: "answer", code, n: 3, pick: 0 })).status, 409, "a question that isn't open can't be answered");
  const again = await a.do({ do: "next", code }); assert.equal(again.data.question.n, 0); assert.ok(again.data.question.left <= r.data.question.left, "asking again doesn't restart the clock");
  const right = await key(code, 0), first = await a.do({ do: "answer", code, n: 0, pick: right });
  assert.equal(first.data.correct, true); assert.ok(first.data.points > 900);
  assert.equal((await a.do({ do: "answer", code, n: 0, pick: (right + 1) % 4 })).data.points, first.data.points, "a second answer changes nothing");
  await a.do({ do: "next", code }); // runs out of time
  await db.query("update app.answers set opened_at = opened_at - interval '20 seconds' where n = 1");
  const late = await a.do({ do: "answer", code, n: 1, pick: await key(code, 1) }); assert.equal(late.data.late, true); assert.equal(late.data.points, 0);
  for (let n = 2; n < 5; n++) { await a.do({ do: "next", code }); assert.equal((await a.do({ do: "answer", code, n, pick: await key(code, n) })).status, 200); }
  const end = (await a.do({ do: "next", code })).data;
  assert.equal(end.done, true); assert.equal(end.result.correct, 4); assert.deepEqual(end.result.marks, [true, null, true, true, true]);
  assert.ok(end.result.summary.xp > 100); assert.equal(end.result.summary.streak, 1); assert.ok(end.result.summary.badges.includes("first-whistle")); assert.ok(end.result.summary.badges.includes("hat-trick"));
  assert.deepEqual((await a.do({ do: "next", code })).data.result.summary, end.result.summary, "looking again pays nothing more");
  assert.equal((await one("select xp from app.players where id = (select player_id from app.game_players where finished_at is not null limit 1)")).xp, end.result.summary.xp);
  assert.equal((await a.do({ do: "daily" })).data.code, code); assert.equal((await a.do({ do: "next", code })).data.done, true, "one try a day");
  assert.match(await (await fetch(`${base}/s/${end.result.slug}`)).text(), /got.*4.*out of.*5/s);
  for (const kind of ["result", "resultlink"]) { const c = await fetch(`${base}/card/${kind}/${end.result.slug}`); assert.equal(c.headers.get("content-type"), "image/png"); assert.ok((await c.arrayBuffer()).byteLength > 9000); }
});
test("two asks at the same moment open one question, and paying at the same moment pays once", async () => {
  const a = new P(), code = (await a.do({ do: "solo", topic: "premier-league" })).data.code;
  const both = await Promise.all([1, 2, 3, 4].map(() => a.do({ do: "next", code }))); assert.ok(both.every((r) => r.data.question.n === 0));
  for (let n = 0; n < 10; n++) { await a.do({ do: "next", code }); await a.do({ do: "answer", code, n, pick: await key(code, n) }); }
  const ends = await Promise.all([1, 2, 3, 4, 5].map(() => a.do({ do: "next", code }))), xp = ends[0].data.result.summary.xp;
  assert.ok(ends.every((r) => r.data.result.summary.xp === xp)); assert.equal((await one("select max(xp) xp from app.players p where exists (select 1 from app.game_players gp join app.games g on g.id = gp.game_id where gp.player_id = p.id and g.kind = 'solo')")).xp, xp);
  assert.equal((await new P().do({ do: "next", code })).status, 401);
});
async function mailToken(to) {
  for (let i = 0; i < 40; i++) { for (const f of await readdir(".emails").catch(() => [])) { const m = JSON.parse(await readFile(`.emails/${f}`, "utf8").catch(() => "{}") || "{}"); if (m.to === to && m.template === "confirm") return m.text.match(/confirm\?t=([\w.-]+)/)[1]; } await wait(100); }
  throw new Error("no email");
}
async function playDaily(p) { const code = (await p.do({ do: "daily" })).data.code; for (let n = 0; n < 5; n++) { await p.do({ do: "next", code }); await p.do({ do: "answer", code, n, pick: await key(code, n) }); } return (await p.do({ do: "next", code })).data.result; }
test("a guest who claims a name keeps everything, and the old cookie stops working", async () => {
  const g = new P(), r = await playDaily(g), mail = `keeper${Date.now()}@x.com`;
  assert.equal((await call("/api/waitlist", { username: "Keeper", email: mail, club: "chelsea" }, { cookie: g.cookie })).status, 200);
  // Confirmed in another browser, as happens when WhatsApp and the mail app open different ones.
  const done = await call("/api/confirm", { kind: "confirm", token: await mailToken(mail) }); assert.equal(done.status, 200);
  const k = await one("select * from app.players where name = 'Keeper'"); assert.equal(k.xp, r.summary.xp); assert.equal(k.guest, false); assert.equal(k.club_id, "chelsea"); assert.equal(k.streak, 1);
  const owner = new P(); owner.cookie = done.cookie; assert.match(await owner.page("/me"), /Keeper/);
  assert.equal((await g.me({ do: "rename", name: "Stolen" })).status, 401, "whoever started the sign-up can't get into the account");
});
test("Google sign-in: a new name, a return visit, and a forged reply", async (t) => {
  if (!process.env.GOOGLE_TOKEN_URL) return t.skip("no fake Google");
  let claims = {}; const fake = createServer((_, res) => res.end(JSON.stringify({ id_token: `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y` }))).listen(new URL(process.env.GOOGLE_TOKEN_URL).port);
  const good = { aud: process.env.GOOGLE_CLIENT_ID, iss: "https://accounts.google.com", exp: Date.now() / 1000 + 600, email: "Gee.Mail@gmail.com", email_verified: true };
  const visit = async (c, tamper) => { claims = c; const a = await fetch(`${base}/api/google/start`, { redirect: "manual" }), cookie = a.headers.get("set-cookie").split(";")[0], state = new URL(a.headers.get("location")).searchParams.get("state"); const r = await fetch(`${base}/api/google/callback?code=abc&state=${tamper ?? encodeURIComponent(state)}`, { headers: { cookie }, redirect: "manual" }); return { to: r.headers.get("location"), cookies: r.headers.getSetCookie() }; };
  try {
    const first = await visit(good); assert.match(first.to, /\/claim\?t=/); const token = new URL(first.to).searchParams.get("t");
    assert.equal((await call("/api/google/claim", { token, username: "Keeper", club: "arsenal" })).status, 409); assert.equal((await call("/api/google/claim", { token, username: "Gee", club: "arsenal" })).status, 200); assert.equal((await one("select guest from app.players where name = 'Gee'")).guest, false);
    const back = await visit({ ...good, email: "geemail@gmail.com" }); assert.match(back.to, /\/home$/); assert.ok(back.cookies.some((c) => c.startsWith("bk_session")));
    for (const bad of [{ aud: "someone-else" }, { iss: "https://evil.example" }, { exp: 1 }, { email_verified: false }]) assert.match((await visit({ ...good, ...bad })).to, /why=google/);
    assert.match((await visit(good, "wrong")).to, /why=google/);
  } finally { fake.close(); }
});
test("a private room from start to podium", async () => {
  const [h, a, b, c] = [await named("Hostie"), await named("Ada", "chelsea"), await named("Bola"), new P()];
  const code = (await h.do({ do: "create", topic: "mixed", max: 3 })).data.code;
  assert.equal((await h.do({ do: "start", code })).status, 409, "not alone");
  assert.equal((await a.do({ do: "join", code: code.toLowerCase() })).status, 200, "codes ignore capitals"); await b.do({ do: "join", code });
  assert.match((await c.do({ do: "join", code })).data.error, /full/); assert.equal((await a.do({ do: "start", code })).status, 403, "only the host starts");
  let s = await a.room(code); assert.equal(s.phase, "lobby"); assert.equal(s.count, 3); assert.equal(s.players[0].name, "Hostie");
  await h.do({ do: "remove", code, name: "Bola" }); assert.equal((await b.room(code)).removed, true); assert.match((await b.do({ do: "join", code })).data.error, /removed/);
  assert.equal((await c.do({ do: "join", code })).status, 200);
  await h.do({ do: "start", code }); s = await h.room(code); assert.equal(s.phase, "countdown"); assert.equal(s.question, undefined, "no question before kick-off");
  assert.match((await b.do({ do: "room-answer", code, n: 0, pick: 0 })).data.error, /closed|not in|Too early/);
  await openAt(code, 0); s = await a.room(code); assert.equal(s.phase, "question"); assert.ok(!/"answer"|fact/.test(JSON.stringify(s)));
  await h.room(code); await c.room(code);
  assert.match((await a.do({ do: "room-answer", code, n: 1, pick: 0 })).data.error, /Too early/);
  for (let n = 0; n < 10; n++) {
    await openAt(code, n); await Promise.all([h.room(code), a.room(code), c.room(code)]);
    const k = await key(code, n);
    await a.do({ do: "room-answer", code, n, pick: k }); await a.do({ do: "room-answer", code, n, pick: (k + 1) % 4 });
    if (n < 6) await h.do({ do: "room-answer", code, n, pick: k }); else await h.do({ do: "room-answer", code, n, pick: (k + 1) % 4 });
    const before = +(await one("select closes_at[$2] t from app.games where code = $1", [code, n + 1])).t;
    if (n === 0) assert.ok(before - Date.now() > 5000, "still waiting for the third player");
    if (n < 9) await c.do({ do: "room-answer", code, n, pick: (k + 2) % 4 });
    if (n === 1) assert.ok(+(await one("select closes_at[2] t from app.games where code = $1", [code])).t - Date.now() < 1000, "everyone answered, so nobody waits out the clock");
    await closeAt(code, n); s = await a.room(code);
    assert.equal(s.phase, "reveal"); assert.equal(s.reveal.answer, k); assert.equal(s.reveal.pick, k); assert.equal(s.reveal.right, n < 6 ? 2 : 1); assert.ok(s.reveal.points >= 500);
    if (n === 4) assert.ok(s.reveal.bonus);
  }
  await openAt(code, 9, 30000);
  const [ra, rh, rc] = await Promise.all([a.room(code), h.room(code), c.room(code)]);
  assert.equal(ra.phase, "finished"); assert.equal(ra.result.place, 1); assert.equal(ra.result.correct, 10); assert.equal(ra.result.field, 3); assert.equal(rh.result.place, 2); assert.equal(rc.result.place, 3);
  assert.ok(ra.result.summary.badges.includes("perfect-10")); assert.equal(ra.result.summary.ratingChange, null, "private rooms don't move ratings"); assert.equal(rc.result.marks[9], null);
  const day = await one("select games, xp from app.player_days where player_id = $1", [a.playerId]); assert.equal(day.xp, ra.result.summary.xp);
  assert.match(await a.page(`/g/${code}/review`), /Report this question/);

  // The winner sends the same questions to someone who wasn't there.
  const ch = (await a.do({ do: "challenge-from", code })).data.code; assert.equal((await a.do({ do: "challenge-from", code })).data.code, ch, "one challenge per game");
  assert.match(await b.page(`/c/${ch}`), /Ada.*got.*10/s); assert.match((await h.do({ do: "challenge", code: ch })).data.error, /already played/);
  await b.do({ do: "challenge", code: ch }); for (let n = 0; n < 10; n++) { await b.do({ do: "next", code: ch }); await b.do({ do: "answer", code: ch, n, pick: await key(ch, n) }); }
  const duel = (await b.do({ do: "next", code: ch })).data.result; assert.equal(duel.table.length, 2); assert.equal(duel.place, 1, "faster, so first");
  assert.equal((await fetch(`${base}/card/challenge/${ch}`)).headers.get("content-type"), "image/png"); assert.equal((await fetch(`${base}/card/room/${code}`)).status, 200);
});
test("quick play: people tapping together meet, the game starts itself, and ratings move", async () => {
  const ps = await Promise.all(Array.from({ length: 4 }, async (_, i) => { await wait(i * 60); return new P(); }));
  const codes = (await Promise.all(ps.map((p) => p.do({ do: "quick" })))).map((r) => r.data.code); assert.equal(new Set(codes).size, 1, "all in one room");
  const code = codes[0]; assert.ok((await ps[0].room(code)).startsAt > Date.now() + 5000);
  await db.query("update app.games set starts_at = now() where code = $1", [code]);
  await Promise.all(ps.map((p) => p.room(code))); assert.equal((await one("select status from app.games where code = $1", [code])).status, "playing");
  assert.match((await new P().do({ do: "join", code })).data.error, /kicked off/);
  await openAt(code, 0); await Promise.all(ps.map((p) => p.room(code))); const k = await key(code, 0);
  await ps[0].do({ do: "room-answer", code, n: 0, pick: k }); await wait(150); await ps[1].do({ do: "room-answer", code, n: 0, pick: k }); await ps[2].do({ do: "room-answer", code, n: 0, pick: (k + 1) % 4 });
  await openAt(code, 9, 30000); const ends = await Promise.all(ps.map((p) => p.room(code)));
  assert.equal(ends[0].result.place, 1); assert.ok(ends[0].result.summary.ratingChange > 0); assert.ok(ends[2].result.summary.ratingChange < 0);
  assert.equal(ends[3].result.played, false); assert.equal(ends[3].result.summary.xp, 0, "no answers, no reward"); assert.equal(ends[0].result.field, 3);
});
test("a lone player waits, and nobody is stranded when the host leaves", async () => {
  const a = await named("Lonely"), b = await named("Second"), q = (await a.do({ do: "quick" })).data.code; assert.equal((await a.room(q)).startsAt, null); await a.do({ do: "leave", code: q });
  const code = (await a.do({ do: "create", topic: "mixed", max: 10 })).data.code; await b.do({ do: "join", code }); await a.do({ do: "leave", code });
  const s = await b.room(code); assert.equal(s.isHost, true); assert.equal(s.count, 1); await b.do({ do: "leave", code }); assert.equal((await b.room(code)).phase, "void");
});
test("showdowns: doors open ten minutes before, the start is fixed, and a cup gives its badge", async () => {
  const soon = new Date(Date.now() + 5 * 60000).toISOString(), later = new Date(Date.now() + 40 * 60000).toISOString();
  assert.equal((await call("/api/admin/do", { do: "event", name: "Test Cup", blurb: "", topic: "mixed", times: [later, soon] }, { cookie: staff })).status, 200);
  const a = await named("Cupper"), b = new P(); assert.match(await a.page("/showdowns"), /Test Cup/); assert.match(await a.page("/"), /Test Cup/);
  assert.match((await a.do({ do: "showdown", at: later })).data.error, /ten minutes/); assert.equal((await a.do({ do: "showdown", at: "2020-01-01T00:00:00.000Z" })).status, 409);
  const [x, y] = await Promise.all([a.do({ do: "showdown", at: soon }), b.do({ do: "showdown", at: soon })]); assert.equal(x.data.code, y.data.code);
  const code = x.data.code; await db.query("update app.games set starts_at = now() where code = $1", [code]); await a.room(code); await openAt(code, 0); await a.room(code); await a.do({ do: "room-answer", code, n: 0, pick: await key(code, 0) }); await openAt(code, 9, 30000);
  assert.ok((await a.room(code)).result.summary.badges.includes("cup-player"));
});
test("suspended players can't play, and staff can cancel a room", async () => {
  const a = await named("Cheat"), b = await named("Fair"), code = (await b.do({ do: "create", topic: "mixed", max: 5 })).data.code;
  await call("/api/admin/do", { do: "suspend", name: "cheat", days: 7, why: "Using a bot" }, { cookie: staff }); assert.equal((await a.do({ do: "daily" })).status, 403); assert.match(await a.page("/home"), /Using a bot/);
  await call("/api/admin/do", { do: "suspend", name: "cheat", days: 0, why: "" }, { cookie: staff }); assert.equal((await a.do({ do: "daily" })).status, 200);
  await call("/api/admin/do", { do: "void", code, reason: "Server trouble" }, { cookie: staff }); const s = await b.room(code); assert.equal(s.phase, "void"); assert.equal(s.voidReason, "Server trouble");
  assert.equal((await call("/api/admin/do", { do: "void", code, reason: "x y z" })).status, 401); assert.ok((await one("select count(*)::int n from app.staff_log")).n >= 3);
});
test("squads: create, join, a full squad, and the armband passing on", async () => {
  const cap = await named("Skipper"), two = await named("Winger"), guest = new P(); await guest.do({ do: "daily" });
  assert.equal((await guest.me({ do: "squad-create", name: "Ghosts" })).status, 403);
  const code = (await cap.me({ do: "squad-create", name: "Moremi Ultras" })).data.code; assert.ok(code); assert.equal((await two.me({ do: "squad-create", name: "moremi ultras" })).status, 409, "names are unique");
  assert.equal((await two.me({ do: "squad-join", code })).status, 200); assert.equal((await two.me({ do: "squad-remove", name: "Skipper" })).status, 403);
  await db.query("insert into app.players (name, guest, squad_id) select 'Fill' || i, false, (select id from app.squads) from generate_series(1,8) i"); assert.match((await (await named("Eleventh")).me({ do: "squad-join", code })).data.error, /full/);
  await cap.me({ do: "squad-leave" }); assert.equal((await one("select squad_captain c from app.players where name = 'Winger'")).c || (await one("select count(*)::int n from app.players where squad_captain and squad_id is not null")).n === 1, true); assert.match(await two.page("/squad"), /Moremi Ultras/);
});
test("rivals hear when you pass them, and blocks hold", async () => {
  const a = await named("Watcher"), b = await named("Climber"); await db.query("update app.players set xp = 50 where name = 'Watcher'"); assert.equal((await a.me({ do: "follow", name: "climber" })).status, 200);
  const code = (await b.do({ do: "daily" })).data.code; for (let n = 0; n < 5; n++) { await b.do({ do: "next", code }); await b.do({ do: "answer", code, n, pick: await key(code, n) }); } await b.do({ do: "next", code });
  assert.match(await a.page("/notices"), /Climber just went past you/); assert.match(await a.page("/me/rivals"), /ahead of you/);
  await b.me({ do: "block", name: "Watcher" }); assert.equal((await a.me({ do: "follow", name: "Climber" })).status, 409); assert.doesNotMatch(await a.page("/me/rivals"), /ahead of you/);
  const room = (await b.do({ do: "create", topic: "mixed", max: 5 })).data.code; assert.match((await a.do({ do: "join", code: room })).data.error, /can't join/);
});
test("under-18s stay off the public tables and have no public profile", async () => {
  const k = await named("Youngster"); await k.me({ do: "welcome", under18: true, school: "unilag", hall: "Moremi Hall" });
  const code = (await k.do({ do: "daily" })).data.code; for (let n = 0; n < 5; n++) { await k.do({ do: "next", code }); await k.do({ do: "answer", code, n, pick: await key(code, n) }); } await k.do({ do: "next", code });
  const other = await (await fetch(`${base}/tables`)).text(); assert.doesNotMatch(other, /Youngster/); assert.match(other, /Hidden player/); assert.match(await (await fetch(`${base}/u/youngster`)).text(), /No one by that name/);
  assert.match(await k.page("/u/youngster"), /Only you can see this page/); assert.match(await k.page("/tables?t=campus"), /University of Lagos/); assert.match(await k.page("/tables/school/unilag"), /Moremi Hall/);
});
test("every page opens for a player, a guest and a stranger", async () => {
  const p = await named("Tourist"), g = new P(); await g.do({ do: "daily" });
  for (const path of ["/home", "/play", "/play/new", "/daily", "/showdowns", "/tables", "/tables?by=all", "/tables?by=rating", "/tables?t=clubs", "/tables?t=campus", "/tables?t=league", "/tables?t=squads", "/tables/club/arsenal", "/me", "/me/badges", "/me/degrees", "/me/rank", "/me/streak", "/me/history", "/me/rivals", "/notices", "/settings", "/squad", "/welcome", "/how-it-works", "/help", "/rules", "/terms", "/privacy", "/about", "/ambassadors", "/creators", "/offline", "/manifest.webmanifest", "/robots.txt", "/sitemap.xml"])
    for (const who of [p, g, new P()]) { const r = await fetch(base + path, { headers: { cookie: who.cookie ?? "" } }); assert.equal(r.status, 200, path); assert.doesNotMatch(await r.text(), /That one's on us|That one&#x27;s on us/, path); }
  for (const path of ["/admin", "/admin/questions", "/admin/questions/bank", "/admin/games", "/admin/players", "/admin/players?name=tourist", "/admin/messages", "/admin/setup", "/admin/log"]) {
    const r = await fetch(base + path, { headers: { cookie: staff } }); assert.equal(r.status, 200, path); assert.doesNotMatch(await r.text(), /Staff only/, path); assert.match(await (await fetch(base + path)).text(), /Staff only/, path); }
});
test("leagues: playing puts you in one, and last week's finish moves you", async () => {
  const p = await named("Leaguer"), code = (await p.do({ do: "daily" })).data.code; await p.do({ do: "next", code }); await p.do({ do: "answer", code, n: 0, pick: await key(code, 0) }); for (let n = 1; n < 5; n++) { await p.do({ do: "next", code }); await p.do({ do: "answer", code, n, pick: 0 }); } await p.do({ do: "next", code });
  assert.match(await p.page("/tables?t=league"), /Division Three/);
  await db.query("with l as (insert into app.leagues (week, division) select date_trunc('week', now() at time zone 'Africa/Lagos')::date - 7, 1 returning id) insert into app.player_weeks (player_id, week, xp, games, league_id) select $1, date_trunc('week', now() at time zone 'Africa/Lagos')::date - 7, 900, 3, id from l", [p.playerId]);
  await db.query("update app.player_weeks set league_id = null where player_id = $1 and week = date_trunc('week', now() at time zone 'Africa/Lagos')::date", [p.playerId]); assert.match(await p.page("/tables?t=league"), /Division One/);
});
test("importing questions from a file, then approving a batch", async () => {
  const q = (n, extra = {}) => ({ text: `Imported question number ${n}?`, options: ["a", "b", "c", "d"], correct_option: 1, category: "africa", difficulty: 2, source_url: "https://example.com", batch: "Import test", ...extra });
  assert.equal((await call("/api/admin/import", [q(1)])).status, 401);
  const r = (await call("/api/admin/import", [q(1), q(2), q(2), q(3, { options: ["a", "a", "b", "c"] }), q(4, { category: "chess" })], { cookie: staff })).data; assert.equal(r.added, 2); assert.equal(r.repeated, 1); assert.equal(r.bad.length, 2);
  const ids = (await db.query("select id from app.questions where batch = 'Import test' order by text")).rows.map((x) => x.id); await call("/api/admin/do", { do: "approve-batch", batch: "Import test", reviewer: "Jerry", ids: [ids[0]] }, { cookie: staff });
  const rows = (await db.query("select status, reviewed_by from app.questions where batch = 'Import test' order by text")).rows; assert.deepEqual(rows, [{ status: "live", reviewed_by: "Jerry" }, { status: "draft", reviewed_by: null }]);
});
test("reports need a question you've played, and downloading and deleting your data both work", async () => {
  const p = await named("Leaver"), code = (await p.do({ do: "daily" })).data.code; await p.do({ do: "next", code }); const played = (await one("select question_ids[1] q from app.games where code = $1", [code])).q, not = (await one("select id from app.questions where id not in (select question_id from app.answers) limit 1")).id;
  assert.equal((await p.me({ do: "report-question", question: not, reason: "The answer is wrong" })).status, 403); assert.equal((await p.me({ do: "report-question", question: played, reason: "The answer is wrong" })).status, 200);
  const file = await (await fetch(`${base}/api/me/export`, { headers: { cookie: p.cookie } })).json(); assert.equal(file.account.username, "Leaver");
  assert.equal((await call("/api/me", {}, { cookie: p.cookie, method: "DELETE" })).status, 200); assert.equal((await one("select count(*)::int n from app.players where name = 'Leaver'")).n, 0); assert.equal((await one("select count(*)::int n from app.answers where player_id = $1", [p.playerId])).n, 0);
});
test("the nightly job needs its secret and finishes cleanly", async () => {
  assert.equal((await fetch(`${base}/api/cron/outbox`)).status, 401);
  const r = await (await fetch(`${base}/api/cron/outbox`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })).json(); assert.deepEqual(r.failed, []); assert.ok((await one("select max(times_shown) n from app.questions")).n > 0);
});
test("pausing stops new games", async () => {
  await call("/api/admin/do", { do: "switch", key: "paused", on: true }, { cookie: staff }); assert.match((await new P().do({ do: "daily" })).data.error, /streak is safe/); await call("/api/admin/do", { do: "switch", key: "paused", on: false }, { cookie: staff }); assert.equal((await new P().do({ do: "daily" })).status, 200);
});
test("a big room runs on the clock, so no phone sleeps through the answer", async () => {
  const ps = Array.from({ length: 32 }, () => new P()), code = (await ps[0].do({ do: "create", topic: "mixed", max: 100 })).data.code;
  await Promise.all(ps.slice(1).map((p, i) => call("/api/play", { do: "join", code }, { ip: `10.9.0.${i}` }).then((r) => { p.cookie = r.cookie; })));
  await ps[0].do({ do: "start", code }); await openAt(code, 0); await Promise.all(ps.map((p) => p.room(code)));
  const closes = async () => +(await one("select closes_at[1] t from app.games where code = $1", [code])).t, before = await closes(), k = await key(code, 0);
  await Promise.all(ps.map((p) => p.do({ do: "room-answer", code, n: 0, pick: k })));
  assert.equal((await one("select count(*)::int n from app.answers a join app.games g on g.id = a.game_id where g.code = $1", [code])).n, 32);
  assert.equal(await closes(), before, "the timetable never moves under a sleeping phone");
  const s = await ps[5].room(code); assert.ok(s.now + s.nextIn >= before && s.now + s.nextIn < before + 1000, "the next request lands on the reveal");
});
