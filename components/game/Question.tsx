"use client";
import { useEffect, useRef, useState } from "react";
import { heartbeat } from "@/lib/sound";
/** The four answers. "answer" is only known after the reveal. */
export function Options({ options, pick, answer, onPick, disabled }: { options: string[]; pick: number | null; answer?: number; onPick: (n: number) => void; disabled: boolean }) {
  return <div className="options corners">{options.map((label, n) => {
    const known = answer !== undefined, right = known && answer === n, wrong = known && pick === n && !right;
    return <button key={n} className={`option${right ? " right" : wrong ? " wrong" : pick === n ? " picked" : ""}`} aria-disabled={disabled} aria-pressed={pick === n} onClick={() => !disabled && onPick(n)}>
      <span>{label}</span><b>{right ? (pick === n ? "Correct" : "Answer") : wrong ? "Yours" : pick === n ? "Locked in" : ""}</b></button>;
  })}</div>;
}
/** A bar that empties smoothly, driven by one CSS animation instead of a re-render each frame. */
export function Clock({ left, total, run, onTick }: { left: number; total: number; run: boolean; onTick?: (seconds: number) => void }) {
  const [s, setS] = useState(Math.ceil(left / 1000)), end = useRef(0), [held, setHeld] = useState(0);
  useEffect(() => {
    if (!run) return setHeld(Math.max(0, end.current - performance.now()) / total); // stop where it was
    end.current = performance.now() + left; setS(Math.ceil(left / 1000));
    const t = setInterval(() => setS(Math.max(0, Math.ceil((end.current - performance.now()) / 1000))), 200);
    return () => clearInterval(t);
  }, [left, run, total]);
  const tick = useRef(onTick); tick.current = onTick;
  useEffect(() => { if (!run) return; tick.current?.(s); if (s <= 5 && s > 0) heartbeat(); }, [s, run]);
  return <div className={`clock${s <= 5 && run ? " hurry" : ""}`}>
    <span className="display" role="timer" aria-label={`${s} seconds left`}>{s}</span>
    <div className="bar"><i key={`${left}${run}`} style={run ? { animation: `drain ${left}ms linear forwards`, ["--from" as string]: Math.min(1, left / total) } : { transform: `scaleX(${Math.min(1, held)})` }} /></div>
  </div>;
}
export const Marks = ({ marks, total }: { marks: (boolean | null)[]; total: number }) => <ol className="marks" aria-label={`${marks.filter(Boolean).length} right so far`}>{Array.from({ length: total }, (_, i) => <li key={i} className={i < marks.length ? (marks[i] ? "yes" : marks[i] === null ? "late" : "no") : ""} />)}</ol>;
