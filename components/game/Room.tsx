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
import { joined, missed as wide, Canvas, SoundButton, Tunnel, useStadium } from "./Stage";
import * as sound from "@/lib/sound";

const kinds = { private: "Private room", public: "Quick play", showdown: "Showdown" } as Record<string, string>;
/**
 * The server says what is happening and how long until that changes. This asks again at that moment.
 * Nothing here decides a score, a clock or an answer.
 */
export function Room({ code, base, guest, name, club }: { code: string; base: string; guest: boolean; name: string; club: string }) {
  const router = useRouter(), pitch = useStadium(club);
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

  // Everyone's shot is taken together, at the reveal.
  const [landed, setLanded] = useState(-1), [table, setTable] = useState(-1), shotN = useRef(-1), revealed = s?.phase === "reveal" ? s.question!.n : -1;
  useEffect(() => {
    if (revealed < 0 || shotN.current === revealed || !s?.reveal) return;
    shotN.current = revealed;
    const r = s.reveal, show = () => setLanded(revealed), later = setTimeout(() => setTable(revealed), 2600);
    if (r.pick === null) { show(); if (s.joined) { sound.whistle(true); sound.groan(); } } else pitch.shoot(r.pick, r.pick === r.answer, show);
    return () => clearTimeout(later);
  }, [revealed]); // eslint-disable-line react-hooks/exhaustive-deps
  const openN = s?.phase === "question" ? s.question!.n : -1;
  useEffect(() => { if (openN >= 0) { pitch.reset(); sound.murmur(0.2); } }, [openN, pitch]);
  useEffect(() => { sound.wake(); sound.murmur(0.1); return () => sound.quiet(); }, []);

  async function answer(n: number, choice: number) {
    if (pick?.n === n) return;
    setPick({ n, pick: choice }); setError(""); sound.wake(); sound.tap(); sound.buzz(12);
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
  if (s.phase === "finished") return s.result ? <ResultView result={s.result} base={base} guest={guest} name={name} club={club} /> : <main className="narrow center"><h1>This one is over.</h1><Link className="btn" href="/play">Find another game</Link></main>;
  const late = offline && <p className="offline" role="alert">Reconnecting. The clock is still running, so hold on.</p>;
  const leave = <Sheet label="Leave" title="Leave this game?" className="plain small">{() => <><p>{s.phase === "lobby" ? "You can come back until kick-off." : "Questions you miss score nothing. You can come back while the game is still on."}</p><button className="btn" onClick={async () => { await send("/api/play", { do: "leave", code }); router.push("/play"); }}>Leave the game</button></>}</Sheet>;

  if (s.phase === "lobby") return <><Canvas pitch={pitch} fixed /><Lobby s={s} code={code} base={base} name={name} late={late} leave={leave} ask={ask} shift={shift.current} /></>;
  const early = !!s.question && !!s.opensAt && s.opensAt - Date.now() - shift.current > 5, walk = s.phase === "countdown" || (early && s.question!.n === 0);
  const q = s.question, r = s.reveal && landed === q?.n ? s.reveal : undefined, mine = !q ? null : pick?.n === q.n ? pick.pick : s.myPick ?? s.reveal?.pick ?? null, moved = r?.place && before ? before - r.place : 0;
  return <main className="match">
    <Canvas pitch={pitch} fixed />{late}
    {walk && <Tunnel ms={s.opensAt! - shift.current - Date.now()}><KickOff at={s.opensAt! - shift.current} /></Tunnel>}
    <div className="playtop"><Marks marks={marks.slice(0, r ? q!.n + 1 : q?.n ?? 0)} total={q?.total ?? 10} /><span className="between">{leave}<SoundButton /></span></div>
    {missed.length > 0 && <p className="notice" role="status">You&apos;re back. You missed question {missed.join(", ")}.</p>}
    <div className="board">{q && (early ? !walk && <h1 className="ask big">{q.n + 1 === q.total ? "Last one." : `Question ${q.n + 1}`}</h1> : <><p className="level">Question {q.n + 1} of {q.total}</p><h1 className="ask">{joined(q.text)}</h1></>)}</div>
    <div ref={pitch.mouth} className="mouth" />
    <div className="takers">{q && !early && <>
      {r ? <p className={`shout display${r.points ? " in" : ""}`}>{!s.joined ? "The answer" : r.points ? `Goal! +${r.points}` : r.pick === null ? "No shot" : wide(r.pick)}</p> : <Clock key={q.n} left={Math.max(0, (s.endsAt ?? 0) - Date.now() - shift.current)} total={timing.answer} run={!s.reveal} onTick={(x) => pitch.tension(x <= 5 ? 1 : 1 - x / 18)} />}
      {r && table === q.n ? <><p className="told"><b>{q.options[r.answer]}.</b> {r.bonus && "Streak bonus included. "}{r.fact}</p><Standings rows={r.top} me={s.joined && r.place ? { place: r.place, score: r.score, moved } : null} /></>
        : <Options options={q.options} pick={mine} answer={r?.answer} disabled={!s.joined || mine !== null || !!s.reveal} onPick={(x) => answer(q.n, x)} />}
      <div className="after" role="status">
        {!s.joined && !r && <p>You&apos;re watching this one.</p>}
        {!s.reveal && mine !== null && <p><b>Ball&apos;s on the spot.</b> {s.answered} of {s.count} have answered.</p>}
        {error && !r && <p><b>{error}</b></p>}
        {r && table !== q.n && <p>{r.right} of {r.players} scored.</p>}
      </div></>}</div>
  </main>;
}
export function Standings({ rows, me }: { rows: Row[]; me: { place: number; score: number; moved: number } | null }) {
  const shown = rows.some((r) => r.me), move = me && me.moved !== 0 ? (me.moved > 0 ? `up ${me.moved}` : `down ${-me.moved}`) : "";
  return <ol className="standings">{rows.map((r) => <li key={r.name + r.place} className={r.me ? "me" : ""}><span className="display">{r.place}</span><Shirt club={clubById(r.club)} width={6} outline="#06291B" /><b>{r.me ? "You" : r.name}</b>{r.me && <small>{move}</small>}<span>{r.score.toLocaleString("en-NG")}</span></li>)}
    {me && !shown && <li className="me"><span className="display">{me.place}</span><i /><b>You</b><small>{move}</small><span>{me.score.toLocaleString("en-NG")}</span></li>}</ol>;
}
function KickOff({ at }: { at: number }) {
  const [left, set] = useState(Math.ceil((at - Date.now()) / 1000));
  useEffect(() => { const t = setInterval(() => set(Math.ceil((at - Date.now()) / 1000)), 100); return () => clearInterval(t); }, [at]);
  useEffect(() => { if (left > 0 && left <= 3) { sound.heartbeat(); sound.murmur(1 - left / 4); } else if (left <= 0) sound.whistle(true); }, [left]);
  return <p className="kick display" role="timer" key={left}>{left > 0 && left <= 3 ? left : left > 3 ? "Ready?" : ""}</p>;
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
