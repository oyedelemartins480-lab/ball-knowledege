import Link from "next/link";
import { Go, JoinCode } from "@/components/Client";
import { Shirt } from "@/components/Shirt";
import { clubById } from "@/lib/clubs";
import { categories, clubTopics } from "@/lib/topics";
import { pool } from "@/lib/db";
export const metadata = { title: "Play" };
export default async function Play() {
  // A topic only shows once it has enough checked questions for a full game.
  const n = (await pool.query("select category, club_id, count(*)::int n from app.questions where status = 'live' and purpose = 'game' group by 1, 2")).rows;
  const ready = (id: string) => n.filter((r) => (id.startsWith("club-") ? r.club_id === id.slice(5) : r.category === id)).reduce((a, r) => a + r.n, 0) >= 10;
  const cats = categories.filter((c) => ready(c.id)), cls = clubTopics.filter((c) => ready(c.id));
  return <main><section className="wrap pagehead"><h1>Pick your game.</h1></section><div className="white sheetup"><div className="wrap grid2">
    <section className="stack" style={{ gap: 18 }}><ul className="rows">
      <li><Go act={{ do: "daily" }} to="/g/CODE" className="rowlink"><b>Daily Ball Check</b><span>Five questions, one try, same for everyone</span></Go></li>
      <li><Go act={{ do: "quick" }} to="/r/CODE" className="rowlink"><b>Quick play</b><span>A live room with whoever is around</span></Go></li>
      <li><Link className="rowlink" href="/showdowns"><b>Showdowns</b><span>Big rooms, every night at 8pm and 10pm</span></Link></li>
      <li><Link className="rowlink" href="/play/new"><b>Private room</b><span>Pick the topic and invite your group chat</span></Link></li></ul><JoinCode /></section>
    <section id="topics"><h2>Practise a topic</h2><p className="muted">Ten questions against the clock. Right answers count towards your degree, for half the XP.</p>
      {cats.length + cls.length === 0 && <p style={{ marginTop: 12 }}>Topics open once we&apos;ve checked enough questions. <b>The daily quiz is ready now.</b></p>}
      <ul className="rows">{cats.map((c) => <li key={c.id}><Go act={{ do: "solo", topic: c.id }} to="/g/CODE" className="rowlink one"><b>{c.name}</b></Go></li>)}</ul>
      <ul className="lineup tight">{cls.map((c) => <li key={c.id}><Go act={{ do: "solo", topic: c.id }} to="/g/CODE" className="shirtlink"><Shirt club={clubById(c.id.slice(5))} width={5} outline="#4A4A4A" />{c.name}</Go></li>)}</ul></section>
  </div></div></main>;
}
