"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { clubById } from "@/lib/clubs";
import type { RoomState, Row } from "@/lib/game";
import { timing } from "@/lib/score";
import { topicById } from "@/lib/topics";
import { send } from "../Bits";
import { Copy, Go, Sheet } from "../Client";
import { Shirt } from "../Shirt";
import { Clock, Marks, Options } from "./Question";
import { ResultView } from "./Result";

const kinds = { private: "Private room", public: "Quick play", showdown: "Showdown" } as Record<string, string>;
/**
 * The server says what is happening and how long until that changes. This asks again at that moment.
 * Nothing here decides a score, a clock or an answer.
 */
export function Room({ code, base, guest, name }: { code: string; base: string; guest: boolean; name: string }) {
  const router = useRouter();
  const [s, setS] = useState<RoomState | null>(null), [gone, setGone] = useState(""), [offline, setOffline] = useState(false), [pick, setPick] = useState<{ n: number; pick: number } | null>(null), [error, setError] = useState("");
  const [marks, setMarks] = useState<(boolean | null)[]>([]), [before, setBefore] = useState<number | null>(null), [missed, setMissed] = useState<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), shift = useRef(0), alive = useRef(true), fails = useRef(0), busy = useRef(false), lastPlace = useRef<{ n: number; place: number | null }>({ n: -1, place: null }), seenN = useRef(-1);

  const ask = useCallback(async () => {
    clearTimeout(timer.current);
    if (busy.current || !alive.current) return;
    busy.current = true;
    let wait = 1000;
    try {
      const r = await fetch(`/api/room/${code}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
      if (r.status === 404) { setGone("This room is gone."); busy.current = false; return; }
      if (!r.ok) throw new Error();
      const d: RoomState = await r.json();
      shift.current = d.now - Date.now();
      fails.current = 0; setOffline(false);
      if (d.question && d.joined) {
        if (seenN.current >= 0 && d.question.n > seenN.current + 1) setMissed(Array.from({ length: d.question.n - seenN.current - 1 }, (_, i) => seenN.current + 2 + i));
        else if (d.question.n > seenN.current) setMissed([]);
        seenN.current = Math.max(seenN.current, d.question.n);
      }
      if (d.reveal && d.question) {
        const n = d.question.n, rv = d.reveal;
        setMarks((m) => { const x = Array.from({ length: n + 1 }, (_, i) => m[i] ?? null); x[n] = rv.pick === null ? null : rv.pick === rv.answer; return x; });
        if (lastPlace.current.n < n) { setBefore(lastPlace.current.place); lastPlace.current = { n, place: rv.place }; }
      }
      setS(d);
      if (d.phase === "finished" || d.phase === "void") { busy.current = false; return; }
      // Spread a full room's requests out a little, so a hundred phones don't knock at once.
      wait = d.nextIn + Math.random() * Math.min(250, d.count * 10);
    } catch { fails.current++; if (fails.current > 1) setOffline(true); wait = Math.min(4000, 600 * fails.current); }
    busy.current = false;
    if (alive.current) timer.current = setTimeout(ask, wait);
  }, [code]);
  useEffect(() => {
    alive.current = true; ask();
    const wake = () => { if (document.visibilityState === "visible") ask(); };
    document.addEventListener("visibilitychange", wake); window.addEventListener("online", wake);
    return () => { alive.current = false; clearTimeout(timer.current); document.removeEventListener("visibilitychange", wake); window.removeEventListener("online", wake); };
  }, [ask]);

  // The question arrives a second early, so a slow network doesn't cost anyone time. Show it exactly when it opens.
  const [, redraw] = useState(0), opens = s?.phase === "question" ? s.opensAt! - shift.current : 0;
  useEffect(() => { const wait = opens - Date.now(); if (opens && wait > 0) { const t = setTimeout(() => redraw((x) => x + 1), wait); return () => clearTimeout(t); } }, [opens]);

  async function answer(n: number, choice: number) {
    if (pick?.n === n) return;
    setPick({ n, pick: choice }); setError("");
    for (let i = 0; i < 3; i++) {
      const r = await send("/api/play", { do: "room-answer", code, n, pick: choice });
      if (r.ok) return ask();
      if (r.status) return setError(r.data.error); // the server heard us and said no
      setOffline(true); await new Promise((ok) => setTimeout(ok, 500));
    }
  }
  if (gone || s?.phase === "void") return <main className="narrow center"><h1>{gone ? "Full time here." : "Game called off."}</h1><p className="soft">{gone || (s?.voidReason ?? "This room was cancelled.")} Your streak is safe.</p><Link className="btn" href="/play">Find another game</Link></main>;
  if (!s) return <main className="narrow center"><p role="status">Finding the room…</p>{offline && <p>No connection. Still trying.</p>}</main>;
  if (s.removed) return <main className="narrow center"><h1>Substituted.</h1><p className="soft">The host removed you from this room.</p><Link className="btn" href="/play">Find another game</Link></main>;
  if (s.phase === "finished") return s.result ? <ResultView result={s.result} base={base} guest={guest} name={name} /> : <main className="narrow center"><h1>This one is over.</h1><Link className="btn" href="/play">Find another game</Link></main>;
  const late = offline && <p className="offline" role="alert">Reconnecting. The clock is still running, so hold on.</p>;
  const leave = <Sheet label="Leave" title="Leave this game?" className="plain small">{() => <><p>{s.phase === "lobby" ? "You can come back until kick-off." : "Questions you miss score nothing. You can come back while the game is still on."}</p><button className="btn" onClick={async () => { await send("/api/play", { do: "leave", code }); router.push("/play"); }}>Leave the game</button></>}</Sheet>;

  if (s.phase === "lobby") return <Lobby s={s} code={code} base={base} name={name} late={late} leave={leave} ask={ask} shift={shift.current} />;
  if (s.phase === "countdown" || (s.question && s.opensAt && s.opensAt - Date.now() - shift.current > 5)) return <main className="narrow center">{late}<KickOff at={s.opensAt! - shift.current} first={!s.question || s.question.n === 0} n={(s.question?.n ?? 0) + 1} total={s.question?.total ?? 10} /><p className="soft">{topicById(s.topic).name}. {s.count} in the room.</p></main>;
  const q = s.question!, mine = pick?.n === q.n ? pick.pick : s.myPick ?? s.reveal?.pick ?? null;
  const r = s.reveal, moved = r?.place && before ? before - r.place : 0;
  return <main className="narrow play">
    {late}
    <div className="playtop"><Marks marks={marks.slice(0, r ? q.n + 1 : q.n)} total={q.total} />{leave}</div>
    {missed.length > 0 && <p className="notice" role="status">You&apos;re back. You missed question {missed.join(", ")}.</p>}
    <section className="card-q">
      <p className="muted level">Question {q.n + 1} of {q.total}</p>
      <h1 className="ask">{q.text}</h1>
      {!r && <Clock key={q.n} left={Math.max(0, s.endsAt! - Date.now() - shift.current)} total={timing.answer} run />}
      {r && <div className="clock told"><span className="display">{!s.joined ? "Answer" : r.points ? `+${r.points}` : r.pick === null ? "No answer" : "Missed"}</span><div className="bar" aria-hidden="true"><i key={q.n} style={{ animation: `drain ${s.nextIn + timing.early}ms linear forwards`, ["--from" as string]: 1 }} /></div></div>}
      <Options options={q.options} pick={mine} answer={r?.answer} disabled={!s.joined || mine !== null || !!r} onPick={(x) => answer(q.n, x)} />
      <div className="after" role="status">
        {!s.joined && !r && <p>You&apos;re watching this one.</p>}
        {!r && mine !== null && <p><b>Locked in.</b> {s.answered} of {s.count} have answered.</p>}
        {error && !r && <p><b>{error}</b></p>}
        {r && <p>{r.bonus && <b>Streak bonus included. </b>}{r.fact} {r.right} of {r.players} got it.</p>}
      </div>
    </section>
    {r && <Standings rows={r.top} me={s.joined && r.place ? { place: r.place, score: r.score, moved } : null} />}
  </main>;
}
export function Standings({ rows, me }: { rows: Row[]; me: { place: number; score: number; moved: number } | null }) {
  const shown = rows.some((r) => r.me), move = me && me.moved !== 0 ? (me.moved > 0 ? `up ${me.moved}` : `down ${-me.moved}`) : "";
  return <ol className="standings">{rows.map((r) => <li key={r.name + r.place} className={r.me ? "me" : ""}><span className="display">{r.place}</span><Shirt club={clubById(r.club)} width={6} outline="#06291B" /><b>{r.me ? "You" : r.name}</b>{r.me && <small>{move}</small>}<span>{r.score.toLocaleString("en-NG")}</span></li>)}
    {me && !shown && <li className="me"><span className="display">{me.place}</span><i /><b>You</b><small>{move}</small><span>{me.score.toLocaleString("en-NG")}</span></li>}</ol>;
}
function KickOff({ at, first, n, total }: { at: number; first: boolean; n: number; total: number }) {
  const [left, set] = useState(Math.ceil((at - Date.now()) / 1000));
  useEffect(() => { const t = setInterval(() => set(Math.ceil((at - Date.now()) / 1000)), 100); return () => clearInterval(t); }, [at]);
  return first ? <p className="kick display" role="timer" key={left}>{left > 0 && left <= 3 ? left : left > 3 ? "Ready?" : "Go"}</p> : <h1>{n === total ? "Last one." : `Question ${n}`}</h1>;
}
function Lobby({ s, code, base, name, late, leave, ask, shift }: { s: RoomState; code: string; base: string; name: string; late: React.ReactNode; leave: React.ReactNode; ask: () => void; shift: number }) {
  const [left, setLeft] = useState<number | null>(null), router = useRouter();
  useEffect(() => { if (!s.startsAt) return setLeft(null); const f = () => setLeft(Math.max(0, Math.ceil((s.startsAt! - Date.now() - shift) / 1000))); f(); const t = setInterval(f, 250); return () => clearInterval(t); }, [s.startsAt, shift]);
  const link = `${base}/r/${code}`, full = s.count >= s.max && !s.joined, topic = topicById(s.topic).name;
  const invite = `Room ${code}. ${topic}, 10 questions. Come and prove you know ball.`;
  return <main className="narrow lobby">
    {late}
    <div className="playtop"><span>{kinds[s.kind]}, {topic.toLowerCase() === "mixed bag" ? "mixed questions" : topic}</span>{s.joined && leave}</div>
    {s.kind === "private" ? <><p className="soft" style={{ marginTop: 18 }}>Room code</p><p className="display roomcode">{code}</p></> : left !== null ? <><p className="soft" style={{ marginTop: 18 }}>Kick-off in</p><p className="display roomcode">{left > 59 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : left}</p></> : <h1 style={{ margin: "26px 0 8px" }}>Waiting for one more player.</h1>}
    {!s.joined ? <div className="stack" style={{ gap: 10 }}>{full ? <><h2>This room is full.</h2><Go act={{ do: "quick" }} to="/r/CODE">Find me another room</Go></> : <><p>{s.players?.find((p) => p.host)?.name ?? "Someone"} wants you in. Ten questions, 15 seconds each. The faster you&apos;re right, the more you score.</p><Go act={{ do: "join", code }} className="btn full">Join the room</Go></>}</div>
      : s.kind === "private" ? <div className="stack" style={{ gap: 10 }}>
        <button className="btn full" onClick={() => { const text = `${invite}\n${link}`; if (navigator.share) navigator.share({ text: invite, url: link }).catch(() => {}); else window.location.href = `https://wa.me/?text=${encodeURIComponent(text)}`; }}>Invite on WhatsApp</button>
        {s.isHost ? <StartButton code={code} count={s.count} ask={ask} /> : <p className="soft" role="status">Waiting for the host to start.</p>}
        <Copy text={link} /></div>
      : s.kind === "public" && left === null ? <div className="stack" style={{ gap: 10 }}><p className="soft">The game starts 20 seconds after someone joins. Bring your own opponent, or practise while it&apos;s quiet.</p><button className="btn full" onClick={() => { window.location.href = `https://wa.me/?text=${encodeURIComponent(`${invite}\n${link}`)}`; }}>Invite a friend</button><button className="btn line full" onClick={async () => { await send("/api/play", { do: "leave", code }); const r = await send("/api/play", { do: "solo", topic: "mixed" }); if (r.ok) router.push(`/g/${r.data.code}`); }}>Play alone instead</button></div>
      : <p className="soft">Keep this page open. The game starts by itself.</p>}
    <h2 style={{ marginTop: 30 }}>{s.count === 1 ? "1 player in" : `${s.count} players in`}</h2>
    <ul className="squadlist">{s.players?.map((p, i) => <li key={p.name + i}><Shirt club={clubById(p.club)} width={6} outline="#06291B" /><b>{p.name}</b>{p.host && <small>Host</small>}{s.isHost && p.name !== name && !p.host && <button className="plain small" onClick={async () => { await send("/api/play", { do: "remove", code, name: p.name }); ask(); }}>Remove</button>}</li>)}</ul>
  </main>;
}
function StartButton({ code, count, ask }: { code: string; count: number; ask: () => void }) {
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  return <><button className="btn line full" aria-busy={busy} onClick={async () => { if (count < 2) return setError("You need at least one more player."); setBusy(true); const r = await send("/api/play", { do: "start", code }); if (r.ok) ask(); else { setBusy(false); setError(r.data.error); } }}>{busy ? "Starting…" : "Start the game"}</button>{error && <p role="alert"><b>{error}</b></p>}</>;
}
