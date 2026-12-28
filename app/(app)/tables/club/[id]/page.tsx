import Link from "next/link";
import { notFound } from "next/navigation";
import { Go } from "@/components/Client";
import { Shirt } from "@/components/Shirt";
import { TableRows } from "@/components/TableRows";
import { clubs } from "@/lib/clubs";
import { getPlayer } from "@/lib/players";
import { clubWars, playersTable } from "@/lib/tables";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, club = clubs.find((c) => c.id === id && id !== "other"); if (!club) notFound();
  const me = await getPlayer(), [rows, wars] = await Promise.all([playersTable("week", me?.club_id === id ? me : null, { club: id }), clubWars(me)]), i = wars.findIndex((w) => w.club.id === id);
  return <main><section className="wrap pagehead withshirt"><div><h1>{club.name} fans</h1><p className="soft">{wars[i].value ? `Place ${i + 1} this week, on ${wars[i].value} points a question.` : "Not enough players yet this week."}</p></div><Shirt club={club} /></section><div className="white sheetup"><div className="narrow text page">{rows.length ? <TableRows rows={rows} unit="XP" /> : <p>Nobody has played for {club.name} this week.</p>}<div className="actions" style={{ marginTop: 20 }}><Go act={{ do: "solo", topic: `club-${id}` }} to="/g/CODE" className="btn">Play {club.name} questions</Go></div><p><Link href="/tables?t=clubs" style={{ lineHeight: "48px" }}>Back to Club Wars</Link></p></div></div></main>;
}
