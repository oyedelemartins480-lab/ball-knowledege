import Link from "next/link";
import { redirect } from "next/navigation";
import { ReadNotices } from "@/components/Client";
import { pool } from "@/lib/db";
import { getPlayer } from "@/lib/players";
import { dateTime } from "@/lib/time";
export const metadata = { title: "Notices" };
export default async function Page() {
  const me = await getPlayer(); if (!me) redirect("/find");
  const list = (await pool.query<{ id: string; text: string; href: string; created_at: Date; read_at: Date | null }>("select * from app.notices where player_id = $1 order by id desc limit 50", [me.id])).rows;
  return <main><ReadNotices /><section className="wrap pagehead"><h1>Notices.</h1></section><div className="white sheetup"><div className="narrow page">{list.length === 0 ? <p>Nothing yet. Badges, degrees and rivals passing you will show up here.</p> : <ul className="rows">{list.map((n) => <li key={n.id}><Link className={`rowlink${n.read_at ? "" : " fresh"}`} href={n.href}><b>{n.text}</b><span>{dateTime(n.created_at)}</span></Link></li>)}</ul>}</div></div></main>;
}
