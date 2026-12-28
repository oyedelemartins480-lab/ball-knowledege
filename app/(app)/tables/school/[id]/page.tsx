import Link from "next/link";
import { notFound } from "next/navigation";
import { TableRows } from "@/components/TableRows";
import { getPlayer } from "@/lib/players";
import { fewestPlayers, hallWars, playersTable, schools } from "@/lib/tables";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, school = (await schools()).find((s) => s.id === id && id !== "other"); if (!school) notFound();
  const me = await getPlayer(), mine = me?.school_id === id ? me : null, [halls, rows] = await Promise.all([hallWars(id, me), playersTable("week", mine, { school: id })]);
  return <main><section className="wrap pagehead"><h1>{school.name.replace(/ \(.*/, "")}</h1></section><div className="white sheetup"><div className="wrap grid2"><section><h2>Hall against hall</h2>{halls.length ? <ol className="wars plain-rows">{halls.map((h, i) => <li key={h.name} className={h.me ? "me" : ""}><span><span className="display">{h.value === null ? "" : i + 1}</span><b>{h.name}</b><span className="num">{h.value ?? `${h.players} of ${fewestPlayers}`}</span></span></li>)}</ol> : <p>No hall has played this week.</p>}</section>
    <section><h2>Top players</h2>{rows.length ? <TableRows rows={rows} unit="XP" /> : <p>Nobody has played this week.</p>}</section></div><p className="wrap"><Link href="/tables?t=campus" style={{ lineHeight: "48px" }}>Back to Campus Wars</Link></p></div></main>;
}
