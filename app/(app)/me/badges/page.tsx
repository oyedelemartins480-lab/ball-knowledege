import { redirect } from "next/navigation";
import { Medal } from "@/components/Awards";
import { badges } from "@/lib/badges";
import { getPlayer } from "@/lib/players";
import { badgesOf } from "@/lib/tables";
export const metadata = { title: "Badges" };
export default async function Page() {
  const me = await getPlayer(); if (!me) redirect("/find");
  const won = await badgesOf(me.id), list = [...badges].sort((a, b) => Number(won.has(b.id)) - Number(won.has(a.id)));
  return <main><section className="wrap pagehead"><h1>{won.size ? `${won.size} on the wall.` : "An empty wall."}</h1><p className="soft">{badges.length - won.size} to go, and some are secret.</p></section><div className="white sheetup"><div className="wrap page"><ul className="cabinet">{list.map((b) => { const on = won.get(b.id); return <li key={b.id} className={on ? "" : "locked"}><Medal id={b.id} locked={!on} /><div><b>{!on && b.secret ? "Secret badge" : b.name}</b><p className="muted">{!on && b.secret ? "Keep playing." : b.how}</p>{on && <small>{on.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</small>}</div></li>; })}</ul></div></div></main>;
}
