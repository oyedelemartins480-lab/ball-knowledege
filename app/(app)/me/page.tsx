import Link from "next/link";
import { redirect } from "next/navigation";
import { Medal } from "@/components/Awards";
import { Shirt } from "@/components/Shirt";
import { badges } from "@/lib/badges";
import { clubById } from "@/lib/clubs";
import { getPlayer } from "@/lib/players";
import { goat, liveStreak, tierOf } from "@/lib/score";
import { badgesOf, history, isGoat, stats } from "@/lib/tables";
import { lagosDay } from "@/lib/time";
import { pinned } from "@/lib/topics";
export const metadata = { title: "Me" };
export default async function Me() {
  const me = await getPlayer();
  if (!me) redirect("/find");
  const [won, s, recent, top] = await Promise.all([badgesOf(me.id), stats(me.id), history(me.id, 3), isGoat(me)]);
  const streak = liveStreak({ streak: me.streak, longest: me.longest_streak, last: me.last_day, freezes: me.freezes }, lagosDay());
  const links: [string, string, string][] = [["/me/degrees", "Degrees", pinned(me.pinned_degree) ?? "None yet"], ["/me/rank", "Rank", top ? goat.name : tierOf(me.xp).name], ["/me/streak", "Streak", `${streak} ${streak === 1 ? "day" : "days"}`], ["/me/history", "Past games", `${s.games}`], ["/me/rivals", "Rivals", ""], ["/squad", "Squad", ""], ...(!me.guest ? [["/me/invite", "Invite friends", ""] as [string, string, string]] : []), ["/settings", "Settings", ""]];
  return <main><section className="narrow" style={{ textAlign: "center" }}><h1 style={{ overflowWrap: "anywhere" }}>{me.name}</h1><p className="soft" style={{ margin: "10px 0 16px", fontSize: 19 }}>{pinned(me.pinned_degree) ?? (top ? goat.name : tierOf(me.xp).name)}</p><Shirt club={clubById(me.club_id)} name={me.guest ? "YOU" : me.name} className="hero-shirt" /></section>
    <div className="white"><div className="narrow mine stack" style={{ gap: 22 }}>
      {me.guest && <section className="nudge"><h2>This name is on loan.</h2><p>Claim your own and everything here comes with you. It takes a minute.</p><Link className="btn full" href="/waitlist">Claim my name</Link></section>}
      <dl className="trio dark"><div><dd className="display">{me.xp.toLocaleString("en-NG")}</dd><dt>XP</dt></div><div><dd className="display">{s.answered ? Math.round((100 * s.correct) / s.answered) : 0}%</dd><dt>right</dt></div><div><dd className="display">{s.ms ? (s.ms / 1000).toFixed(1) : "0"}s</dd><dt>average</dt></div></dl>
      <section><div className="between"><h2>Badges</h2><Link href="/me/badges">{won.size} of {badges.length}</Link></div><ul className="medals">{won.size ? [...won.keys()].slice(0, 4).map((b) => <li key={b}><Medal id={b} /></li>) : badges.slice(0, 4).map((b) => <li key={b.id}><Medal id={b.id} locked /></li>)}</ul></section>
      <dl className="facts" style={{ marginTop: 0 }}>{links.map(([href, label, value]) => <Link key={href} href={href}><dt>{label}</dt><dd className="muted">{value}</dd></Link>)}</dl>
      {!me.guest && <Link href={`/u/${me.name.toLowerCase()}`} style={{ lineHeight: "48px" }}>See my public profile</Link>}
      {recent.length === 0 && <p className="muted">Play one game and this page starts filling up.</p>}
    </div></div></main>;
}
