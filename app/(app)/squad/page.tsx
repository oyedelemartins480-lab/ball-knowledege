import Link from "next/link";
import { redirect } from "next/navigation";
import { Copy, Go, Sheet, ShareCard } from "@/components/Client";
import { TableRows } from "@/components/TableRows";
import { site } from "@/lib/config";
import { getPlayer } from "@/lib/players";
import { squadById, squadMembers, squadSize } from "@/lib/squads";
import { StartSquad } from "./StartSquad";
export const metadata = { title: "Squad" };
export default async function Page() {
  const me = await getPlayer(); if (!me) redirect("/find");
  const s = me.squad_id ? await squadById(me.squad_id) : null;
  if (!s) return <main><section className="wrap pagehead"><h1>Three to ten. One name.</h1><p className="soft">Your squad&apos;s score is the average of its members, so everybody has to turn up.</p></section><div className="white sheetup"><div className="narrow page">{me.guest ? <Link className="btn full" href="/waitlist">Claim my name first</Link> : <StartSquad />}</div></div></main>;
  const members = await squadMembers(s.id), link = `${site.url}/squad/join/${s.code}`;
  return <main><section className="wrap pagehead"><h1>{s.name}</h1><p className="soft">{members.length < 3 ? `${3 - members.length} more to enter the squad table.` : `${Math.round(members.reduce((a, m) => a + m.xp, 0) / members.length).toLocaleString("en-NG")} XP a member this week.`}</p></section><div className="white sheetup"><div className="narrow page stack">
    <TableRows unit="XP" rows={members.map((m, i) => ({ place: i + 1, name: m.name, club: m.club_id, value: m.xp, me: m.id === me.id, link: true }))} />
    {members.length < squadSize && <><ShareCard text={`Join ${s.name} on Ball Knowledge. We need you.`} link={link} kind="squad">Invite a member</ShareCard><Copy text={link} /></>}
    {me.squad_captain && members.length > 1 && <Sheet label="Remove a member" title="Who's leaving?"><ul className="rows">{members.filter((m) => m.id !== me.id).map((m) => <li key={m.id} className="between slot"><b>{m.name}</b><Go url="/api/player" act={{ do: "squad-remove", name: m.name }} className="plain small">Remove</Go></li>)}</ul></Sheet>}
    <Sheet label="Leave this squad" title={`Leave ${s.name}?`}><p>{me.squad_captain && members.length > 1 ? "The armband goes to your longest-serving member." : members.length === 1 ? "You're the last one, so the squad closes." : "You can join another squad straight away."}</p><Go url="/api/player" act={{ do: "squad-leave" }} className="btn">Leave the squad</Go></Sheet></div></div></main>;
}
