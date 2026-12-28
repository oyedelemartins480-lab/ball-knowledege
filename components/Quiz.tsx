"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
type Question = { id: string; q: string; options: string[]; answer?: number; fact?: string };
type Set3 = { token: string | null; questions: Question[] };
// Only used when the question bank can't be reached, so the page never shows an empty box.
const spare: Set3 = { token: null, questions: [
  { id: "a", q: "Which country won the men's football gold at the 1996 Olympics?", options: ["Argentina", "Nigeria", "Brazil", "Portugal"], answer: 1, fact: "Nigeria beat Argentina 3-2 in the final." },
  { id: "b", q: "Who came off the bench to score five goals in nine minutes against Wolfsburg in 2015?", options: ["Thomas Müller", "Arjen Robben", "Robert Lewandowski", "Franck Ribéry"], answer: 2, fact: "Bayern were 1-0 down when he came on. They won 5-1." },
  { id: "c", q: "Who scored the first ever Premier League goal, in 1992?", options: ["Alan Shearer", "Eric Cantona", "Brian Deane", "Mark Hughes"], answer: 2, fact: "He scored it for Sheffield United against Manchester United." },
] };
const verdicts = ["Highlights merchant. Claim your name and study.", "You watch, but you blink. Claim your name and fix it.", "Not bad. You might know ball small.", "Okay. You know ball. Put your name on it."];
const levels = ["Easy one first", "Warming up", "The hard one"];
const limit = 15;
const read = () => { try { return JSON.parse(localStorage.getItem("bk_seen") ?? "[]") as string[]; } catch { return []; } };
// Remember the last 45 of 60, so a replay always brings new questions.
const remember = (ids: string[]) => { try { localStorage.setItem("bk_seen", JSON.stringify([...read().filter((x) => !ids.includes(x)), ...ids].slice(-45))); } catch {} };

export function Quiz({ open = false }: { open?: boolean }) {
  const [set, setSet] = useState<Set3 | null>(null), [i, setI] = useState(0), [pick, setPick] = useState<number | null | undefined>(undefined);
  const [result, setResult] = useState<{ answer: number; fact?: string | null } | null>(null);
  const [left, setLeft] = useState(limit), [score, setScore] = useState(0), [over, setOver] = useState(false);
  const next = useRef<HTMLButtonElement>(null);
  const load = useCallback(async () => {
    setSet(null); setI(0); setPick(undefined); setResult(null); setLeft(limit); setScore(0); setOver(false);
    try {
      const r = await fetch(`/api/quiz?seen=${read().join(",")}`, { signal: AbortSignal.timeout(5000) });
      const { quiz } = await r.json();
      if (quiz) { remember(quiz.questions.map((q: Question) => q.id)); return setSet(quiz); }
    } catch {}
    setSet(spare);
  }, []);
  useEffect(() => { load(); }, [load]);

  const answer = useCallback(async (n: number | null) => {
    if (!set || pick !== undefined) return;
    setPick(n);
    const q = set.questions[i];
    let r: { answer: number; fact?: string | null } | null = q.answer === undefined ? null : { answer: q.answer, fact: q.fact };
    for (let tries = 0; !r && tries < 2; tries++) try {
      const res = await fetch("/api/quiz", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: set.token, n: i, pick: n }), signal: AbortSignal.timeout(6000) });
      if (res.ok) r = await res.json(); else if (res.status === 410) return load();
    } catch {}
    if (!r) return setResult({ answer: -1, fact: "We lost the connection on that one, so it doesn't count against you." });
    if (r.answer === n) setScore((s) => s + 1);
    setResult(r);
  }, [set, i, pick, load]);

  const ticking = !!set && i > 0 && pick === undefined && !over;
  useEffect(() => { if (!ticking) return; const t = setInterval(() => setLeft((x) => x - 1), 1000); return () => clearInterval(t); }, [ticking]);
  useEffect(() => { if (ticking && left <= 0) answer(null); }, [ticking, left, answer]);
  useEffect(() => { if (result) next.current?.focus({ preventScroll: true }); }, [result]);

  if (!set) return <div className="quiz"><div className="score" role="status"><p className="muted">Picking your three questions…</p></div></div>;
  if (over) return (
    <div className="quiz"><div className="score" role="status">
      <p className="display">{score} out of 3</p><p>{verdicts[score]}</p>
      <Link className="btn" href="/waitlist" onClick={() => { try { sessionStorage.setItem("bk_score", String(score)); } catch {} }}>Claim my name</Link>
      {open ? <Link href="/daily" style={{ lineHeight: "48px" }}>Play today&apos;s five first</Link> : <button className="plain" onClick={load}>Give me three new ones</button>}
    </div></div>
  );
  const q = set.questions[i], out = pick === null;
  return (
    <div className="quiz">
      <div className="row"><span>Question {i + 1} of 3</span><span>{i === 0 ? "No clock on this one" : out ? "Time up" : `${Math.max(left, 0)} seconds`}</span></div>
      <div className="bar"><i style={{ transform: `scaleX(${i === 0 ? 1 : Math.max(left, 0) / limit})` }} /></div>
      <p className="muted level">{levels[i]}</p>
      <h2>{q.q}</h2>
      <div className="options">
        {q.options.map((label, n) => {
          const right = result?.answer === n, wrong = !!result && n === pick && !right && result.answer >= 0;
          return <button key={q.id + n} className={`option${right ? " right" : wrong ? " wrong" : pick === n ? " picked" : ""}`} aria-disabled={pick !== undefined} onClick={() => answer(n)}><span>{label}</span><b>{right ? (pick === n ? "Correct" : "Answer") : wrong ? "Wrong" : ""}</b></button>;
        })}
      </div>
      <div className="after" role="status">{result && <>
        <p>{result.answer >= 0 && <b>{result.answer === pick ? "You know ball. " : out ? "Too slow. " : "Missed it. "}</b>}{result.fact}</p>
        <button ref={next} className="btn full" onClick={() => { if (i === 2) return setOver(true); setI(i + 1); setPick(undefined); setResult(null); setLeft(limit); }}>{i === 2 ? "See my score" : "Next question"}</button>
      </>}</div>
    </div>
  );
}
