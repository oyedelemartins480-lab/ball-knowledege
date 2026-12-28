// Runs the whole waitlist against a running site and a throwaway database.
//   npm run build && npm start      (one terminal)
//   DATABASE_URL=... npm test       (another)
// It empties the waitlist first, so it refuses any database that isn't on this computer.
import assert from "node:assert/strict";
import { readdir, readFile, rm } from "node:fs/promises";
import { before, after, test } from "node:test";
import pg from "pg";
const base = process.env.TEST_URL ?? "http://localhost:3000";
const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error("Tests only run against a local database.");
const db = new pg.Client({ connectionString: url });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
before(async () => { await db.connect(); await db.query("truncate app.accounts, app.players, app.games, app.outbox, app.rate_limits, app.questions cascade"); await db.query("update app.settings set value = 'no' where key = 'open'"); await rm(".emails", { recursive: true, force: true }); });
after(() => db.end());

const call = (path, body, { cookie, method = "POST", origin = base, ip = "1.1.1.1" } = {}) =>
  fetch(base + path, { method, headers: { "Content-Type": "application/json", "x-forwarded-for": ip, ...(origin && { origin }), ...(cookie && { cookie }) }, body: JSON.stringify(body ?? {}) });
const join = (username, email, club = "chelsea", extra = {}, o) => call("/api/waitlist", { username, email, club, ...extra }, o);
async function mail(to, template) {
  for (let i = 0; i < 40; i++) {
    for (const f of (await readdir(".emails").catch(() => [])).sort().reverse()) {
      if (!f.endsWith(`-${template}.json`)) continue;
      const m = JSON.parse(await readFile(`.emails/${f}`, "utf8").catch(() => "{}") || "{}");
      if (m.to === to) return m;
    }
    await wait(100);
  }
  throw new Error(`no ${template} email for ${to}`);
}
const token = (m, path) => m.text.match(new RegExp(`/${path}\\?t=([\\w.-]+)`))[1];
async function confirmed(username, email, club, extra) {
  assert.equal((await join(username, email, club, extra)).status, 200);
  const r = await call("/api/confirm", { kind: "confirm", token: token(await mail(email, "confirm"), "confirm") });
  assert.equal(r.status, 200);
  return r.headers.get("set-cookie").split(";")[0];
}
const row = async (name) => (await db.query("select * from app.accounts where lower(username) = lower($1)", [name])).rows[0];
let tobi;

test("sign up, confirm, land on your page", async () => {
  assert.equal((await join("Tobi", "tobi@gmail.com")).status, 200);
  assert.equal((await row("tobi")).confirmed_at, null);
  const t = token(await mail("tobi@gmail.com", "confirm"), "confirm");
  await fetch(`${base}/confirm?t=${t}`); // what an email scanner does
  assert.equal((await row("tobi")).confirmed_at, null, "opening the link must not confirm");
  const r = await call("/api/confirm", { kind: "confirm", token: t });
  tobi = r.headers.get("set-cookie").split(";")[0];
  assert.match(r.headers.get("set-cookie"), /HttpOnly/i);
  assert.ok((await row("tobi")).confirmed_at);
  assert.match(await (await fetch(base + "/me", { headers: { cookie: tobi } })).text(), /Tobi<!-- --> is yours/);
  assert.equal((await call("/api/confirm", { kind: "confirm", token: t })).status, 200, "a second tap is fine");
  await mail("tobi@gmail.com", "name-held");
});
test("a name can only be worn once, whatever the capitals", async () => {
  assert.equal((await join("TOBI", "other@x.com")).status, 409);
  assert.equal((await (await fetch(base + "/api/username?u=tObI")).json()).free, false);
});
test("twenty people race for the same name and one wins", async () => {
  const all = await Promise.all(Array.from({ length: 20 }, (_, i) => join("Okocha", `fan${i}@x.com`, "other", {}, { ip: `2.2.2.${i}` })));
  assert.equal(all.filter((r) => r.status === 200).length, 1);
  assert.equal(all.filter((r) => r.status === 409).length, 19);
});
test("one inbox gets one name", async () => {
  assert.equal((await join("Tobi2", "t.o.b.i+spam@gmail.com")).status, 200);
  assert.equal(await row("tobi2"), undefined);
  await mail("tobi@gmail.com", "already-on-list");
});
test("sign-up gives the same answer for a listed and an unlisted email", async () => {
  const a = await join("Fresh1", "tobi@gmail.com"), b = await join("Fresh2", "new@x.com");
  assert.deepEqual([a.status, await a.text()], [b.status, await b.text()]);
});
test("an unconfirmed name goes back in the pot", async () => {
  await join("Kanu", "ghost@x.com");
  await db.query("update app.accounts set hold_expires_at = now() - interval '1 minute' where username = 'Kanu'");
  assert.equal((await join("Kanu", "real@x.com")).status, 200);
  assert.equal((await row("kanu")).email, "real@x.com");
});
test("friends count only once confirmed, and emails go out at one and three", async () => {
  await join("Ghosty", "g@x.com", "arsenal", { ref: "tobi" });
  const id = (await row("tobi")).id, n = async () => Number((await db.query("select count(*) from app.accounts where referred_by=$1 and confirmed_at is not null", [id])).rows[0].count);
  assert.equal(await n(), 0);
  await confirmed("Ada", "ada@x.com", "arsenal", { ref: "tobi" });
  await mail("tobi@gmail.com", "friend-joined");
  // Two friends confirm in the same instant.
  await join("Bola", "bola@x.com", "arsenal", { ref: "TOBI" }); await join("Chidi", "chidi@x.com", "liverpool", { ref: "tobi" });
  const [b, c] = await Promise.all([mail("bola@x.com", "confirm"), mail("chidi@x.com", "confirm")]);
  await Promise.all([b, c].map((m) => call("/api/confirm", { kind: "confirm", token: token(m, "confirm") })));
  assert.equal(await n(), 3);
  await mail("tobi@gmail.com", "recruiter-badge");
  assert.equal(Number((await db.query("select count(*) from app.outbox where dedupe_key like 'friend%' and entry_id=$1", [id])).rows[0].count), 2);
});
test("links can't be forged, changed, expired or swapped", async () => {
  const t = token(await mail("tobi@gmail.com", "confirm"), "confirm"), [data, sig] = t.split(".");
  const other = Buffer.from(Buffer.from(data, "base64url").toString().replace(/\.[0-9a-f-]{36}\./, `.${(await row("ada")).id}.`)).toString("base64url");
  for (const bad of ["", "x", `${data}.${"A".repeat(43)}`, `${other}.${sig}`, `${t}.x`]) assert.equal((await call("/api/confirm", { kind: "confirm", token: bad })).status, 410);
  const manage = token(await mail("tobi@gmail.com", "name-held"), "email");
  assert.equal((await call("/api/confirm", { kind: "login", token: manage })).status, 410, "an unsubscribe link must not sign you in");
});
test("email choices and one-tap unsubscribe", async () => {
  const m = await mail("tobi@gmail.com", "name-held"), t = token(m, "email");
  assert.equal((await call("/api/preferences", { token: t, launch: true, cup: false, friends: true })).status, 200);
  assert.equal((await row("tobi")).wants_cup, false);
  const oneTap = m.headers["List-Unsubscribe"].match(/<.*(\/api\/unsubscribe.*)>/)[1];
  assert.equal((await fetch(base + oneTap, { method: "POST", body: "List-Unsubscribe=One-Click" })).status, 200);
  assert.equal((await row("tobi")).wants_launch, false);
});
test("bad input and other websites are refused", async () => {
  assert.equal((await join("ab", "a@x.com")).status, 400);
  assert.equal((await join("a' or 1=1", "a@x.com")).status, 400);
  assert.equal((await join("Finidi", "not-an-email")).status, 400);
  assert.equal((await join("Finidi", "f@x.com", "fake-club")).status, 400);
  assert.equal((await join("admin", "f@x.com")).status, 409);
  assert.equal((await join("Finidi", "f@x.com", "chelsea", {}, { origin: "https://evil.example" })).status, 403);
  assert.equal((await join("Robot", "r@x.com", "chelsea", { website: "http://spam" })).status, 200);
  assert.equal(await row("robot"), undefined, "a bot is ignored quietly");
});
test("rate limits: one email can't be flooded, a shared network still can sign up", async () => {
  const codes = []; for (let i = 0; i < 6; i++) codes.push((await join(`Flood${i}`, "victim@x.com", "chelsea", {}, { ip: `3.3.3.${i}` })).status);
  assert.deepEqual(codes, [200, 200, 200, 200, 429, 429]);
  const hostel = await Promise.all(Array.from({ length: 40 }, (_, i) => join(`Hall${i}`, `hall${i}@x.com`, "other", {}, { ip: "4.4.4.4" })));
  assert.ok(hostel.every((r) => r.status === 200));
});
test("private pages stay private", async () => {
  assert.equal((await fetch(base + "/me/invite", { redirect: "manual" })).status, 307);
  assert.equal((await fetch(base + "/api/admin/export")).status, 401);
  assert.equal((await fetch(base + "/api/cron/outbox")).status, 401);
  assert.equal((await call("/api/admin/login", { password: "wrong" })).status, 401);
  for (const p of ["/i/tobi", "/race"]) assert.doesNotMatch(await (await fetch(base + p)).text(), /@gmail\.com/);
});
test("pictures are made for every share size", async () => {
  for (const k of ["status", "link"]) { const r = await fetch(`${base}/card/${k}/tobi`); assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "image/png"); }
});
test("the question bank refuses unchecked questions and pulls reported ones", async () => {
  const add = (text, status) => db.query("insert into app.questions (text, options, correct_option, category, difficulty, source_url, status) values ($1, '{a,b,c,d}', 1, 'world-cup', 1, 'https://example.com', $2) returning id", [text, status]);
  await assert.rejects(add("Who won the 2010 World Cup?", "live"), /live_needs_a_reviewer/);
  const id = (await add("Who won the 2010 World Cup?", "draft")).rows[0].id;
  await assert.rejects(add("who won the 2010 world cup", "draft"), /questions_no_duplicates/);
  await db.query("update app.questions set status='live', reviewed_by='Jerry', reviewed_at=now() where id=$1", [id]);
  for (const r of ["a", "b", "c"]) await db.query("insert into app.question_reports (question_id, reporter, reason) values ($1,$2,'wrong')", [id, r]);
  assert.equal((await db.query("select status from app.questions where id=$1", [id])).rows[0].status, "pulled");
});
test("deleting your details removes everything", async () => {
  const cookie = await confirmed("Yekini", "yekini@x.com", "other"), id = (await row("yekini")).id;
  assert.equal((await call("/api/me", {}, { cookie, method: "DELETE" })).status, 200);
  await mail("yekini@x.com", "deleted");
  assert.equal(await row("yekini"), undefined);
  assert.equal(Number((await db.query("select count(*) from app.outbox where entry_id=$1 or (sent_at is not null and to_email is not null)", [id])).rows[0].count), 0);
  assert.equal((await fetch(base + "/me/invite", { headers: { cookie }, redirect: "manual" })).status, 307);
});

test("the landing quiz: one of each difficulty, no answers sent, no repeats, answers checked here", async () => {
  await db.query("delete from app.questions");
  for (let d = 1; d <= 3; d++) for (let k = 0; k < 4; k++)
    await db.query("insert into app.questions (text, options, correct_option, category, difficulty, source_url, status, reviewed_by, reviewed_at, purpose, fact) values ($1, '{Right,x,y,z}', 1, 'world-cup', $2, 'https://example.com', 'live', 'Jerry', now(), 'signup', 'A fact')", [`Question number ${k} of level ${d}?`, d]);
  await db.query("insert into app.questions (text, options, correct_option, category, difficulty, source_url, purpose) values ('An unchecked question here?', '{a,b,c,d}', 1, 'world-cup', 1, 'https://example.com', 'signup')");
  const seen = [];
  for (let round = 0; round < 4; round++) {
    const { quiz } = await (await fetch(`${base}/api/quiz?seen=${seen.join(",")}`)).json();
    assert.deepEqual(quiz.questions.map((q) => q.q.match(/level (\d)/)[1]), ["1", "2", "3"]);
    assert.ok(quiz.questions.every((q) => !seen.includes(q.id)), "no repeats until the pool runs out");
    assert.doesNotMatch(JSON.stringify(quiz), /correct|fact/);
    seen.push(...quiz.questions.map((q) => q.id));
    const right = quiz.questions[0].options.indexOf("Right");
    const hit = await (await call("/api/quiz", { token: quiz.token, n: 0, pick: right })).json();
    assert.deepEqual(hit, { answer: right, fact: "A fact" });
    const miss = await (await call("/api/quiz", { token: quiz.token, n: 1, pick: null })).json();
    assert.equal(miss.answer, quiz.questions[1].options.indexOf("Right"), "running out of time still shows the answer");
  }
  assert.ok((await (await fetch(`${base}/api/quiz?seen=${seen.join(",")}`)).json()).quiz, "after seeing everything it starts again");
  assert.equal((await call("/api/quiz", { token: "made.up", n: 0, pick: 0 })).status, 410);
  assert.deepEqual((await db.query("select sum(times_shown)::int s, sum(times_correct)::int c from app.questions")).rows[0], { s: 8, c: 4 });
});
test("only staff can approve questions", async () => {
  const id = (await db.query("select id from app.questions where status='draft' limit 1")).rows[0].id;
  const q = { id, action: "approve", reviewer: "Martins", text: "A question that was checked?", options: ["a", "b", "c", "d"], correct: 2, fact: "", category: "africa", club: null, difficulty: 2, source: "https://example.com" };
  assert.equal((await call("/api/admin/questions", q)).status, 401);
  const cookie = (await call("/api/admin/login", { password: process.env.ADMIN_PASSWORD ?? "local-admin-pass" }, { ip: "9.9.9.9" })).headers.get("set-cookie").split(";")[0];
  assert.equal((await call("/api/admin/questions", q, { cookie })).status, 200);
  const r = (await db.query("select * from app.questions where id=$1", [id])).rows[0];
  assert.deepEqual([r.status, r.reviewed_by, r.correct_option], ["live", "Martins", 2]);
});
test("every email picture loads, and nobody can make their own", async () => {
  const pictures = new Set();
  for (const f of await readdir(".emails")) for (const m of JSON.parse(await readFile(`.emails/${f}`, "utf8")).html.matchAll(/src="([^"]+)"/g)) pictures.add(m[1].replace(/&#38;/g, "&"));
  const sample = [...pictures].filter((p) => /\/mail\/(turf|logo|end)|\/mail\/(held|pass|front-three|centre|full-time)/.test(p)).slice(0, 12);
  assert.ok(sample.length > 5);
  for (const p of sample) assert.equal((await fetch(p.replace(/^https?:\/\/[^/]+/, base))).status, 200, p);
  assert.equal((await fetch(`${base}/mail/held/Rude?c=arsenal&s=guess`)).status, 404);
});
