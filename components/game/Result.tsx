"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { badgeById } from "@/lib/badges";
import { clubById } from "@/lib/clubs";
import type { Result } from "@/lib/game";
import { grid, rankProgress } from "@/lib/score";
import { topicById } from "@/lib/topics";
import { Certificate, Medal } from "../Awards";
import { Go, ShareCard } from "../Client";
import { Shirt } from "../Shirt";
import { Standings } from "./Room";
import { Backdrop } from "./Stage";

const nth = (n: number) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th");
const fmt = (n: number) => n.toLocaleString("en-NG");
export function ResultView({ result: r, base, guest, name, club }: { result: Result; base: string; guest: boolean; name: string; club: string }) {
  const moments = momentsOf(r), [step, setStep] = useState(0);
  if (step < moments.length) return <Moment m={moments[step]} r={r} base={base} name={name} next={() => setStep(step + 1)} club={club} />;
  const daily = r.kind === "daily", room = ["private", "public", "showdown"].includes(r.kind), podium = room || r.kind === "challenge", link = `${base}/s/${r.slug}`;
  const headline = !r.played ? "Full time." : daily ? `${r.correct} out of ${r.total}` : podium && r.place && r.table.length > 1 ? (r.place === 1 ? "You won." : `You came ${nth(r.place)}.`) : `${r.correct} out of ${r.total}`;
  const text = daily ? `Ball Knowledge daily: ${r.correct}/${r.total}\n${grid(r.marks)}` : room && r.place ? `I came ${nth(r.place)} of ${r.field} on Ball Knowledge, ${r.correct}/${r.total} right.\n${grid(r.marks)}` : `${r.correct}/${r.total} on ${topicById(r.topic).name}. Think you know more?\n${grid(r.marks)}`;
  const top = r.table.slice(0, 3), order = [top[1], top[0], top[2]].filter(Boolean);
  return <main>
    <Backdrop club={r.table[0]?.club ?? club} party={r.played && (r.place === 1 && (r.field ?? 0) > 1 || r.correct === r.total)} className="narrow resulttop">
      <h1>{headline}</h1>
      {r.played && <p className="soft">{r.highlight}</p>}
      {podium && r.table.length > 1 && <ol className="podium">{order.map((p) => <li key={p.place + p.name} className={`p${p.place}`}><Shirt club={clubById(p.club)} name={p.name.slice(0, 12)} /><div><span className="display">{p.place}</span><b>{p.me ? "You" : p.name}</b><small>{fmt(p.score)}</small></div></li>)}</ol>}
      {r.played && <><p className="gridmarks" aria-label={`${r.correct} right of ${r.total}`}>{grid(r.marks)}</p>
        {daily && <p className="soft">{(r.field ?? 0) > 9 ? `Better than ${Math.max(0, Math.round((100 * (r.field! - r.place!)) / r.field!))}% of today's players. ` : ""}New questions at midnight.</p>}</>}
    </Backdrop>
    <div className="white"><div className="narrow mine stack" style={{ gap: 14 }}>
      {r.played ? <>
        {r.kind === "solo" ? <Go act={{ do: "challenge-from", code: r.code }} to="/c/CODE" className="btn full">Challenge a friend with these questions</Go> : <ShareCard image={r.slug ? `/card/result/${r.slug}` : undefined} text={text} link={link} kind={r.kind}>Share my result</ShareCard>}
        {room && <Go act={{ do: "challenge-from", code: r.code }} to="/c/CODE" className="btn line full">Challenge a friend with these questions</Go>}
        {guest && <section className="nudge"><h2>Keep this score.</h2><p>You&apos;re playing as {name}. Claim your own name and your points, streak and badges come with you.</p><Link className="btn full" href="/waitlist">Claim my name</Link></section>}
        <Progress r={r} />
        {podium && r.table.length > 3 && <><h2>Final table</h2><Standings rows={r.table} me={null} /></>}
        {(r.summary.badges ?? []).length > 0 && <><h2>New badges</h2><ul className="medals">{r.summary.badges!.map((b) => <li key={b}><Medal id={b} /><b>{badgeById(b)?.name}</b></li>)}</ul></>}
      </> : <p>You didn&apos;t answer anything in this one, so it doesn&apos;t count for or against you.</p>}
      <div className="actions">{r.kind === "solo" ? <Go act={{ do: "solo", topic: r.topic }} to="/g/CODE" className="btn line">Play again</Go> : r.kind === "public" || r.kind === "showdown" ? <Go act={{ do: "quick" }} to="/r/CODE" className="btn line">Play again</Go> : r.kind === "private" ? <Link className="btn line" href="/play/new">New room</Link> : <Link className="btn line" href="/play">Play more</Link>}
        {r.played && <Link className="btn line" href={`/g/${r.code}/review`}>See the answers</Link>}</div>
      <p style={{ textAlign: "center" }}><Link href="/home" style={{ lineHeight: "48px" }}>Home</Link></p>
    </div></div>
  </main>;
}
function Progress({ r }: { r: Result }) {
  const s = r.summary, after = rankProgress(s.after ?? 0), before = rankProgress(s.before ?? 0);
  const [w, setW] = useState(before.now.id === after.now.id ? before.share : 0);
  useEffect(() => { const t = setTimeout(() => setW(after.share), 350); return () => clearTimeout(t); }, [after.share]);
  if (s.after === undefined) return null;
  return <section className="xp"><div className="between"><h2>+{fmt(s.xp)} XP</h2>{!!s.ratingChange && <b>Rating {fmt(s.rating!)} ({s.ratingChange > 0 ? "+" : ""}{s.ratingChange})</b>}</div>
    <div className="bar tall"><i style={{ transform: `scaleX(${w})`, transition: "transform .9s cubic-bezier(.2,0,0,1)" }} /></div>
    <p className="muted">{after.next ? `${after.now.name}. ${fmt(after.left)} XP to ${after.next.name}.` : "Legend. Only the GOAT tier is above you."}{s.streak ? ` ${s.streak}-day streak${s.streakEvent === "saved" ? ", saved by your freeze" : ""}.` : ""}{s.streakEvent === "lost" ? " Your old streak ended, so this is day one of the next." : ""}</p></section>;
}
type M = { kind: "rank"; name: string } | { kind: "degree"; level: number; subject: string; title: string } | { kind: "streak"; days: number };
function momentsOf(r: Result): M[] {
  const key = `bk_seen_${r.code}`;
  if (typeof window === "undefined") return [];
  const s = r.summary, list: M[] = [...(s.rankUp ? [{ kind: "rank" as const, name: s.rankUp }] : []), ...(s.degrees ?? []).map((d) => ({ kind: "degree" as const, ...d })), ...(s.milestone ? [{ kind: "streak" as const, days: s.milestone }] : [])];
  try { if (sessionStorage.getItem(key)) return []; } catch {}
  return list;
}
function Moment({ m, r, base, name, next, club }: { m: M; r: Result; base: string; name: string; next: () => void; club: string }) {
  useEffect(() => () => { try { sessionStorage.setItem(`bk_seen_${r.code}`, "1"); } catch {} }, [r.code]);
  const text = m.kind === "rank" ? `I just reached ${m.name} on Ball Knowledge.` : m.kind === "degree" ? `${name}, ${m.title}. Earned, not bought.` : `${m.days} days in a row on Ball Knowledge.`;
  return <Backdrop club={club} party className="momentstage"><main className="narrow center moment">
    {m.kind === "rank" ? <><p className="soft">You&apos;ve moved up. You are now</p><p className="display huge">{m.name}</p></> : m.kind === "degree" ? <Certificate name={name} title={m.title} subject={m.subject} level={m.level} /> : <><p className="display huge">{m.days} days</p><p className="soft">In a row. Most people don&apos;t get past two.</p></>}
    <ShareCard text={text} link={base} kind={m.kind}>Share it</ShareCard>
    <button className="plain" onClick={next}>Carry on</button>
  </main></Backdrop>;
}
