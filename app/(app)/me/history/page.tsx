import Link from "next/link";
import { redirect } from "next/navigation";
import { getPlayer } from "@/lib/players";
import { history } from "@/lib/tables";
import { dateTime } from "@/lib/time";
import { topicById } from "@/lib/topics";
export const metadata = { title: "Past games" };
const kinds: Record<string, string> = { daily: "Daily Ball Check", solo: "Practice", challenge: "Challenge", private: "Private room", public: "Quick play", showdown: "Showdown" };
export default async function Page() {
  const me = await getPlayer(); if (!me) redirect("/find");
  const games = await history(me.id, 50);
  return <main><section className="wrap pagehead"><h1>Past games.</h1></section><div className="white sheetup"><div className="narrow page">{games.length === 0 ? <><p>No games yet. Today&apos;s five takes about a minute.</p><Link className="btn" style={{ marginTop: 14 }} href="/daily">Play today&apos;s five</Link></> : <ul className="rows">{games.map((g) => <li key={g.code}><Link className="rowlink" href={`/g/${g.code}/review`}><b>{kinds[g.kind]}{g.topic !== "mixed" && `, ${topicById(g.topic).name}`}</b><span>{g.correct} of {g.total} right{g.place && g.field && g.field > 1 ? `, place ${g.place} of ${g.field}` : ""}. {dateTime(g.at)}</span></Link></li>)}</ul>}</div></div></main>;
}
