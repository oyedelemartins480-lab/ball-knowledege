"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { clubById } from "@/lib/clubs";
import * as sound from "@/lib/sound";
import { type Corner, Stadium } from "@/lib/stadium";

const lookOf = (club: string) => (club === "other" ? { body: "#1E9E62", sleeve: "#FFFFFF" } : clubById(club));
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** One stadium behind the page. The goal lines itself up with whatever element holds "mouth". */
export function useStadium(club: string, people = true) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null), mouth = useRef<HTMLDivElement>(null), stadium = useRef<Stadium | null>(null);
  useEffect(() => {
    if (!canvas) return;
    const s = (stadium.current = new Stadium(canvas, () => mouth.current?.getBoundingClientRect() ?? null, lookOf(club), calm(), people));
    s.start();
    let wait: ReturnType<typeof setTimeout>, first = true;
    const watch = new ResizeObserver(() => { if (first) { first = false; return; } clearTimeout(wait); wait = setTimeout(() => s.resize(), 60); });
    watch.observe(canvas); if (mouth.current) watch.observe(mouth.current);
    document.fonts?.ready.then(() => s.resize());
    return () => { clearTimeout(wait); watch.disconnect(); s.stop(); stadium.current = null; };
  }, [canvas, club, people]);
  return useMemo(() => ({
    setCanvas, mouth,
    /** Takes the kick, then calls back when the ball arrives. */
    shoot(corner: number, goal: boolean, then: () => void) {
      const s = stadium.current; if (!s) return then();
      sound.kick(); sound.buzz(15);
      s.onLand = (g) => { if (g) { sound.roar(); sound.buzz([30, 40, 90]); } else { if (corner === 0) sound.post(); sound.groan(); sound.buzz(60); } then(); };
      s.shoot(corner as Corner, goal);
    },
    reset() { stadium.current?.reset(); }, tension(t: number) { stadium.current?.setTension(t); sound.murmur(t); }, celebrate() { stadium.current?.celebrate(150); sound.roar(); }, line() { stadium.current?.resize(); },
  }), []);
}
export type Pitch = ReturnType<typeof useStadium>;
export const Canvas = ({ pitch, fixed }: { pitch: Pitch; fixed?: boolean }) => <canvas ref={pitch.setCanvas} className={`stadium${fixed ? " fixed" : ""}`} aria-hidden="true" />;
/** A stadium behind a page's heading: home, results, the front page. */
export function Backdrop({ club, party, children, className = "" }: { club: string; party?: boolean; children: React.ReactNode; className?: string }) {
  const pitch = useStadium(club, false);
  useEffect(() => { if (party) { const t = setTimeout(() => pitch.celebrate(), 350); return () => clearTimeout(t); } }, [party, pitch]);
  useEffect(() => () => sound.quiet(), []);
  return <section className={`backdrop ${className}`}><Canvas pitch={pitch} /><div ref={pitch.mouth} className="mouth far" aria-hidden="true" />{children}</section>;
}
export function SoundButton() {
  const [on, set] = useState(true);
  useEffect(() => set(sound.soundOn()), []);
  return <button type="button" className="soundbtn" aria-pressed={on} aria-label={on ? "Turn sound off" : "Turn sound on"} onClick={() => { sound.setSound(!on); set(!on); }}><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d={on ? "M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" : "M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>;
}
/** Walking out: a dark tunnel that opens onto the pitch. */
export function Tunnel({ ms, children }: { ms: number; children?: React.ReactNode }) {
  return <div className="tunnel"><svg viewBox="-50 -50 100 100" aria-hidden="true" style={{ animationDuration: `${Math.max(300, ms)}ms` }}><path fillRule="evenodd" d="M-4000 -4000H4000V4000H-4000Z M-13 17V-8A13 11 0 0 1 13 -8V17Z" fill="#010705" /><path d="M-13 17V-8A13 11 0 0 1 13 -8V17" fill="none" stroke="#17382A" strokeWidth="1.4" /></svg><div className="tunnel-text">{children}</div></div>;
}
/** What to shout when the shot stays out. The stadium sends a wrong top-left shot against the post. */
export const missed = (corner: number | null) => (corner === 0 ? "Off the post" : "Saved");
/** Keeps "2016-17" and "3-2" on one line. */
export const joined = (text: string) => text.replace(/(\d)-(\d)/g, "$1\u2060-\u2060$2");
