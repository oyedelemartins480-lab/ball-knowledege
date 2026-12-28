import Link from "next/link";
import { redirect } from "next/navigation";
import { Go } from "@/components/Client";
import { pool } from "@/lib/db";
import { getPlayer } from "@/lib/players";
import { pushKeys } from "@/lib/push";
import { schools, unilagHalls } from "@/lib/tables";
import { getEntry } from "@/lib/waitlist";
import { Settings } from "./Settings";
export const metadata = { title: "Settings" };
export default async function Page() {
  const me = await getPlayer(); if (!me) redirect("/find");
  const [entry, blocked] = await Promise.all([getEntry(me.id), pool.query<{ name: string }>("select p.name from app.blocks b join app.players p on p.id = b.blocked_id where b.player_id = $1 order by 1", [me.id])]);
  return <main><section className="wrap pagehead"><h1>Settings.</h1>{entry && <p className="soft" style={{ overflowWrap: "anywhere" }}>Signed in as {entry.email}</p>}</section><div className="white sheetup"><div className="narrow page">
    <Settings pushKey={pushKeys().publicKey} schools={await schools()} halls={unilagHalls} me={{ name: me.name, guest: me.guest, club: me.club_id, school: me.school_id ?? "", hall: me.hall ?? "", showName: me.show_name, under18: me.under_18, reminders: me.reminders, hour: me.reminder_hour }} />
    {blocked.rows.length > 0 && <section className="setting"><h2>Blocked players</h2><ul className="rows">{blocked.rows.map((b) => <li key={b.name} className="between slot"><b>{b.name}</b><Go url="/api/player" act={{ do: "unblock", name: b.name }} className="plain small">Unblock</Go></li>)}</ul></section>}
    <section className="setting"><h2>Help and rules</h2><ul className="rows">{[["/how-it-works", "How it works"], ["/help", "Help"], ["/rules", "Community rules"], ["/terms", "Terms"], ["/privacy", "Privacy"], ...(entry ? [["/email", "Emails I get"]] : [])].map(([h, t]) => <li key={h}><Link className="rowlink one" href={h}><b>{t}</b></Link></li>)}</ul></section>
  </div></div></main>;
}
