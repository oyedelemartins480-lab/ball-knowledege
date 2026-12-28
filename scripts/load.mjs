// Fills rooms with pretend players and measures how long the server takes.
//   npm run load -- --rooms 5 --players 40 --seconds 90
// Only ever point it at your own computer: it refuses anything else.
const arg = (n, d) => Number(process.argv[process.argv.indexOf(`--${n}`) + 1]) || d;
const base = process.env.TEST_URL ?? "http://localhost:3000", rooms = arg("rooms", 5), each = arg("players", 40), seconds = arg("seconds", 90);
if (!/localhost|127\.0\.0\.1/.test(base)) throw new Error("The load test only runs against this computer.");
const times = { state: [], answer: [], join: [] }, wait = (ms) => new Promise((r) => setTimeout(r, ms)); let failed = 0, stop = false;
async function hit(kind, path, body, cookie, ip) {
  const t = performance.now();
  try {
    const r = await fetch(base + path, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", origin: base, "x-forwarded-for": ip, ...(cookie && { cookie }) }, body: body && JSON.stringify(body) });
    const data = await r.json(); times[kind].push(performance.now() - t); if (r.status >= 500) failed++;
    return { data, cookie: r.headers.get("set-cookie")?.split(";")[0] };
  } catch { failed++; return { data: {} }; }
}
async function player(i, code, onReady) {
  const ip = `10.0.${i >> 8}.${i & 255}`, j = await hit("join", "/api/play", { do: "join", code }, null, ip), cookie = j.cookie; let done = -1; onReady();
  while (!stop) {
    const { data: s } = await hit("state", `/api/room/${code}`, null, cookie, ip);
    if (s.phase === "finished" || s.phase === "void") return;
    if (s.phase === "question" && s.question.n > done && s.joined) { done = s.question.n; const n = done, open = Math.max(0, s.opensAt - s.now); setTimeout(() => stop || hit("answer", "/api/play", { do: "room-answer", code, n, pick: i % 4 }, cookie, ip), open + 800 + Math.random() * 9000); }
    await wait((s.nextIn ?? 1000) + Math.random() * 250);
  }
}
const all = []; let ready = 0;
for (let r = 0; r < rooms; r++) {
  const host = await hit("join", "/api/play", { do: "create", topic: "mixed", max: 100 }, null, `10.1.0.${r}`), code = host.data.code;
  const before = ready; for (let i = 0; i < each; i++) all.push(player(r * each + i, code, () => ready++));
  while (ready < before + each) await wait(50);
  await hit("join", "/api/play", { do: "start", code }, host.cookie, `10.1.0.${r}`);
}
console.log(`${rooms} rooms of ${each} are playing`); await wait(seconds * 1000); stop = true; await Promise.race([Promise.all(all), wait(5000)]);
for (const [k, v] of Object.entries(times)) { v.sort((a, b) => a - b); const at = (p) => Math.round(v[Math.floor(v.length * p)] ?? 0); console.log(`${k}: ${v.length} requests, half under ${at(0.5)}ms, 95% under ${at(0.95)}ms, slowest ${Math.round(v.at(-1) ?? 0)}ms`); }
console.log(`${failed} failed`); process.exit(failed ? 1 : 0);
