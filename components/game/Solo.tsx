"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SoloState } from "@/lib/game";
import { timing } from "@/lib/score";
import { topicById } from "@/lib/topics";
import { send } from "../Bits";
import { Clock, Marks, Options } from "./Question";
import { ResultView } from "./Result";

type Told = { answer: number; fact: string | null; points: number; correct: boolean; late: boolean; score: number };
/** Daily, solo and challenge games: one player, one clock at a time. The next clock only starts when you ask for it. */
export function Solo({ code, base, guest, name }: { code: string; base: string; guest: boolean; name: string }) {
  const router = useRouter();
  const [state, setState] = useState<SoloState | null>(null), [pick, setPick] = useState<number | null>(null), [told, setTold] = useState<Told | null>(null), [error, setError] = useState(""), [waiting, setWaiting] = useState(true);
  const sent = useRef(false), nextButton = useRef<HTMLButtonElement>(null);
  const next = useCallback(async () => {
    setWaiting(true); setError("");
    const r = await send("/api/play", { do: "next", code });
    setWaiting(false);
    if (r.status === 401) return router.replace("/find");
    if (!r.ok) return setError(r.data.error ?? "No connection. Try again.");
    sent.current = false; setPick(null); setTold(null); setState(r.data);
  }, [code, router]);
  const first = useRef(false);
  useEffect(() => { if (!first.current) { first.current = true; next(); } }, [next]);
  const n = state?.question?.n ?? -1;
  const answer = useCallback(async (choice: number | null) => {
    if (sent.current || n < 0) return;
    sent.current = true; setPick(choice);
    for (let i = 0; i < 4; i++) {
      const r = await send("/api/play", { do: "answer", code, n, pick: choice });
      if (r.ok) { setError(""); return setTold(r.data); }
      if (r.status && r.status < 500) return setError(r.data.error);
      setError("Reconnecting. Your answer is saved on this phone.");
      await new Promise((ok) => setTimeout(ok, 800 * (i + 1)));
    }
    setError("We couldn't reach the server."); setTold(null);
  }, [code, n]);
  const left = state?.question?.left;
  useEffect(() => { if (left === undefined || told || pick !== null) return; const t = setTimeout(() => answer(null), left); return () => clearTimeout(t); }, [left, told, pick, answer]);
  useEffect(() => { if (told) nextButton.current?.focus({ preventScroll: true }); }, [told]);

  if (state?.done && state.result) return <ResultView result={state.result} base={base} guest={guest} name={name} />;
  const q = state?.question;
  if (!q) return <main className="narrow center">{error ? <><h1>Lost the pass.</h1><p>{error}</p><button className="btn" onClick={next}>Try again</button></> : <p role="status">Getting your questions…</p>}</main>;
  const marks = told ? [...state.marks, told.late ? null : told.correct] : state.marks, last = q.n + 1 === q.total;
  return <main className="narrow play">
    <div className="playtop"><Marks marks={marks} total={q.total} /><b className="score-now">{(told?.score ?? state.score).toLocaleString("en-NG")}</b></div>
    <section className="card-q">
      <p className="muted level">Question {q.n + 1} of {q.total}{state.topic !== "mixed" && `, ${topicById(state.topic).name}`}</p>
      <h1 className="ask">{q.text}</h1>
      <Clock left={q.left} total={timing.answer} run={!told && pick === null} />
      <Options options={q.options} pick={pick} answer={told?.answer} disabled={pick !== null || !!told} onPick={answer} />
      <div className="after" role="status">
        {told && <><p><b>{told.late ? "Time up. " : told.correct ? `+${told.points}. ` : "Not that one. "}</b>{told.fact}</p>
          <button ref={nextButton} className="btn full" aria-busy={waiting} onClick={next}>{waiting ? "One second…" : last ? "See my result" : "Next question"}</button></>}
        {error && !told && <><p><b>{error}</b></p>{sent.current && <button className="btn full" onClick={next}>Carry on</button>}</>}
      </div>
    </section>
  </main>;
}
