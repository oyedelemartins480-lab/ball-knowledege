import Link from "next/link";
import { redirect } from "next/navigation";
import { Go } from "@/components/Client";
import { Shirt } from "@/components/Shirt";
import { clubById } from "@/lib/clubs";
import { getPlayer } from "@/lib/players";
import { recentOpponents, rivals } from "@/lib/tables";
export const metadata = { title: "Rivals" };
export default async function Page() {
  const me = await getPlayer(); if (!me) redirect("/find");
  const [list, recent] = await Promise.all([rivals(me), recentOpponents(me)]);
  return <main><section className="wrap pagehead"><h1>Rivals.</h1><p className="soft">We tell you the moment one of them goes past you.</p></section><div className="white sheetup"><div className="narrow page">
    {list.length === 0 && <p>You&apos;re not following anyone yet. Follow someone you&apos;ve played, or open a name on the <Link href="/tables">tables</Link>.</p>}
    <ul className="squadlist light">{list.map((r) => <li key={r.name}><Shirt club={clubById(r.club_id)} width={6} outline="#4A4A4A" /><span style={{ flex: 1 }}><Link href={`/u/${r.name.toLowerCase()}`}><b>{r.name}</b></Link><br /><span className="muted small">{r.xp > me.xp ? `${(r.xp - me.xp).toLocaleString("en-NG")} XP ahead of you` : `${(me.xp - r.xp).toLocaleString("en-NG")} XP behind you`}{r.wins + r.losses > 0 ? `. You've won ${r.wins}, lost ${r.losses}` : ""}</span></span><Go url="/api/player" act={{ do: "unfollow", name: r.name }} className="plain small">Unfollow</Go></li>)}</ul>
    {recent.length > 0 && <><h2 style={{ marginTop: 28 }}>You played these lately</h2><ul className="squadlist light">{recent.map((r) => <li key={r.name}><Shirt club={clubById(r.club_id)} width={6} outline="#4A4A4A" /><b style={{ flex: 1 }}>{r.name}</b><Go url="/api/player" act={{ do: "follow", name: r.name }} className="plain small">Follow</Go></li>)}</ul></>}</div></div></main>;
}
