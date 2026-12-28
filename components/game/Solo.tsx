"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SoloState } from "@/lib/game";
import { timing } from "@/lib/score";
import { topicById } from "@/lib/topics";
import { send } from "../Bits";
import { Clock, Marks, Options } from "./Question";
import { ResultView } from "./Result";
import { joined, missed, Canvas, SoundButton, Tunnel, useStadium } from "./Stage";
import * as sound from "@/lib/sound";

type Told = { answer: number; fact: string | null; points: number; correct: boolean; late: boolean; score: number };
/** Daily, solo and challenge games: one player, one clock at a time. The next clock only starts when you ask for it. */
const walk = 1700;
export function Solo({ code, base, guest, name, club, fresh }: { code: string; base: string; guest: boolean; name: string; club: string; fresh: boolean }) {
  const router = useRouter(), pitch = useStadium(club), [walking, setWalking] = useState(fresh), [landed, setLanded] = useState(false);
  const [state, setState] = useState<SoloState | null>(null), [pick, setPick] = useState<number | null>(null), [told, setTold] = useState<Told | null>(null), [error, setError] = useState(""), [waiting, setWaiting] = useState(true);
  const sent = useRef(false), nextButton = useRef<HTMLButtonElement>(null);
  const next = useCallback(async () => {
    setWaiting(true); setError("");
    const r = await send("/api/play", { do: "next", code });
    setWaiting(false);
    if (r.status === 401) return router.replace("/find");
    if (!r.ok) return setError(r.data.error ?? "No connection. Try again.");
    sent.current = false; setPick(null); setTold(null); setLanded(false); pitch.reset(); if (!r.data.done) sound.whistle(); setState(r.data);
  }, [code, router, pitch]);
  const first = useRef(false);
  useEffect(() => { if (first.current) return; first.current = true;
    sound.wake(); sound.murmur(0.15);
    // The clock hasn't started yet, so there's time to walk out of the tunnel.
    if (!fresh || matchMedia("(prefers-reduced-motion: reduce)").matches) { setWalking(false); next(); } else setTimeout(() => { setWalking(false); next(); }, walk);
  }, [next, fresh]);
  useEffect(() => () => sound.quiet(), []);
  const n = state?.question?.n ?? -1;
  const answer = useCallback(async (choice: number | null) => {
    if (sent.current || n < 0) return;
    sent.current = true; setPick(choice); if (choice !== null) sound.tap();
    for (let i = 0; i < 4; i++) {
      const r = await send("/api/play", { do: "answer", code, n, pick: choice });
      if (r.ok) {
        const t: Told = r.data; setError(""); setTold(t);
        if (choice === null || t.late) { sound.whistle(true); sound.groan(); return setLanded(true); }
        return pitch.shoot(choice, t.correct, () => setLanded(true));
      }
      if (r.status && r.status < 500) return setError(r.data.error);
      setError("Reconnecting. Your answer is saved on this phone.");
      await new Promise((ok) => setTimeout(ok, 800 * (i + 1)));
    }
    setError("We couldn't reach the server."); setTold(null);
  }, [code, n, pitch]);
  const left = state?.question?.left;
  useEffect(() => { if (left === undefined || told || pick !== null) return; const t = setTimeout(() => answer(null), left); return () => clearTimeout(t); }, [left, told, pick, answer]);
  useEffect(() => { if (landed) nextButton.current?.focus({ preventScroll: true }); }, [landed]);

  if (state?.done && state.result) return <ResultView result={state.result} base={base} guest={guest} name={name} club={club} />;
  const q = state?.question, seen = told && landed ? told : null;
  const marks = !state ? [] : seen ? [...state.marks, seen.late ? null : seen.correct] : state.marks, last = !!q && q.n + 1 === q.total;
  return <main className="match">
    <Canvas pitch={pitch} fixed />
    {walking && <Tunnel ms={walk}><p>Walk out.</p></Tunnel>}
    <div className="playtop">{q && <Marks marks={marks} total={q.total} />}<span className="between"><b className="score-now">{(seen?.score ?? state?.score ?? 0).toLocaleString("en-NG")}</b><SoundButton /></span></div>
    <div className="board">{q ? <>
      <p className="level">Question {q.n + 1} of {q.total}{state!.topic !== "mixed" && `, ${topicById(state!.topic).name}`}</p>
      <h1 className="ask">{joined(q.text)}</h1></> : error ? <><h1>Lost the pass.</h1><p>{error}</p><button className="btn" onClick={next}>Try again</button></> : !walking && <p role="status">Getting your questions…</p>}</div>
    <div ref={pitch.mouth} className="mouth" />
    {q && <div className="takers">
      {seen ? <p className={`shout display${seen.correct ? " in" : ""}`}>{seen.correct ? `Goal! +${seen.points}` : seen.late ? "Time up" : missed(pick)}</p> : <Clock left={q.left} total={timing.answer} run={!told && pick === null} onTick={(x) => pitch.tension(x <= 5 ? 1 : 1 - x / 18)} />}
      <Options options={q.options} pick={pick} answer={seen?.answer} disabled={pick !== null || !!told} onPick={answer} />
      <div className="after" role="status">
        {seen && <>{seen.fact && <p>{seen.fact}</p>}<button ref={nextButton} className="btn full" aria-busy={waiting} onClick={next}>{waiting ? "One second…" : last ? "See my result" : "Next question"}</button></>}
        {error && !told && <><p><b>{error}</b></p>{sent.current && <button className="btn full" onClick={next}>Carry on</button>}</>}
      </div></div>}
  </main>;
}
