import Link from "next/link";
import { Countdown, Go } from "@/components/Client";
import { doorsOpen, nextSlots } from "@/lib/game";
import { clock, dayName, lagosDay } from "@/lib/time";
import { topicById } from "@/lib/topics";
export const metadata = { title: "Showdowns" };
export default async function Showdowns() {
  const slots = await nextSlots(3), now = Date.now(), next = slots[0], days = [...new Set(slots.map((s) => lagosDay(s.at)))], open = +next.at - now < doorsOpen;
  return <main><section className="wrap pagehead"><p className="soft">Next kick-off, Lagos time</p><p className="display huge">{clock(next.at)}</p><p className="soft" style={{ fontSize: 20 }}>{open ? "Doors are open. " : <>Starts in <Countdown to={+next.at} now={now} />. </>}{next.players > 1 ? `${next.players} players are in.` : ""}</p>
    <div style={{ maxWidth: 440, marginTop: 18 }}>{open ? <Go act={{ do: "showdown", at: next.at.toISOString() }} to="/r/CODE" className="btn full">Take my seat</Go> : <p><b>Doors open ten minutes before.</b> <Link href="/daily">Play today&apos;s five</Link> while you wait.</p>}</div></section>
    <div className="white sheetup"><div className="wrap page">{days.map((d) => { const list = slots.filter((s) => lagosDay(s.at) === d); return <section key={d} style={{ marginBottom: 26 }}><h2>{d === lagosDay() ? "Tonight" : dayName(list[0].at)}</h2><ul className="rows">{list.map((s) => <li key={+s.at} className="between slot"><span className="display">{clock(s.at)}</span><span style={{ flex: 1 }}><b>{s.event?.name ?? "Showdown"}</b><br /><span className="muted">{topicById(s.topic).name === "Mixed bag" ? "Mixed questions" : topicById(s.topic).name}</span></span></li>)}</ul></section>; })}
      <p className="muted">Ten questions, about four minutes. Up to 100 players a room, and a new room opens when one fills. Results change your rating.</p></div></div></main>;
}
