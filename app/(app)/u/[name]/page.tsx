import type { Metadata } from "next";
import Link from "next/link";
import { Medal } from "@/components/Awards";
import { Go, Report, ShareCard } from "@/components/Client";
import { Shirt } from "@/components/Shirt";
import { badgeById } from "@/lib/badges";
import { clubById } from "@/lib/clubs";
import { site } from "@/lib/config";
import { pool } from "@/lib/db";
import { getPlayer, playerByName } from "@/lib/players";
import { goat, liveStreak, tierOf } from "@/lib/score";
import { badgesOf, degreesOf, isGoat } from "@/lib/tables";
import { lagosDay } from "@/lib/time";
import { degreeTitle, pinned } from "@/lib/topics";
type P = { params: Promise<{ name: string }> };
const visible = (p: { under_18: boolean | null; show_name: boolean } | null) => !!p && p.under_18 === false && p.show_name;
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await playerByName((await params).name).catch(() => null);
  if (!p || !visible(p)) return { title: "Player", robots: { index: false } };
  const title = `${p.name}, ${pinned(p.pinned_degree) ?? tierOf(p.xp).name}`;
  return { title, robots: { index: false }, openGraph: { title, description: "Think you know more ball?", images: [{ url: `/card/link/${p.name}`, width: 1200, height: 630 }] } };
}
export default async function Page({ params }: P) {
  const p = await playerByName((await params).name), me = await getPlayer(), mine = !!p && p.id === me?.id;
  if (!p || (!mine && !visible(p))) return <main className="narrow center"><h1>No one by that name.</h1><p className="soft">They may have a private profile, or the name is still free.</p><Link className="btn" href="/tables">See the tables</Link></main>;
  const [won, degrees, top, link] = await Promise.all([badgesOf(p.id), degreesOf(p.id), isGoat(p), me ? pool.query("select exists (select 1 from app.follows where player_id = $1 and rival_id = $2) follows, exists (select 1 from app.blocks where player_id = $1 and blocked_id = $2) blocked", [me.id, p.id]).then((r) => r.rows[0]) : { follows: false, blocked: false }]);
  const earned = degrees.filter((d) => d.level > 0);
  return <main><section className="narrow" style={{ textAlign: "center" }}><h1 style={{ overflowWrap: "anywhere" }}>{p.name}</h1><p className="soft" style={{ margin: "10px 0 16px", fontSize: 19 }}>{pinned(p.pinned_degree) ?? (top ? goat.name : tierOf(p.xp).name)}</p><Shirt club={clubById(p.club_id)} name={p.name} className="hero-shirt" /></section><div className="white"><div className="narrow mine stack">
    {mine && !visible(p) && <p className="nudge">Only you can see this page{p.under_18 === null ? <>. <Link href="/welcome"><b>Tell us your age</b></Link> to open it.</> : "."}</p>}
    <dl className="trio dark"><div><dd className="display">{p.xp.toLocaleString("en-NG")}</dd><dt>XP</dt></div>{p.rated_games > 0 && <div><dd className="display">{p.rating}</dd><dt>rating</dt></div>}<div><dd className="display">{liveStreak({ streak: p.streak, longest: p.longest_streak, last: p.last_day, freezes: p.freezes }, lagosDay())}</dd><dt>day streak</dt></div></dl>
    {mine ? <ShareCard text="My name is on the shirt. Is yours?" link={`${site.url}/u/${p.name.toLowerCase()}`} image={`/card/status/${p.name.toLowerCase()}`} kind="profile">Share my profile</ShareCard> : <Go url="/api/player" act={{ do: link.follows ? "unfollow" : "follow", name: p.name }} className={`btn full${link.follows ? " line" : ""}`}>{link.follows ? "Stop following" : "Make them a rival"}</Go>}
    {earned.length > 0 && <section><h2>Degrees</h2><ul className="rows">{earned.map((d) => <li key={d.subject} className="slot"><b>{degreeTitle(d.level, d.subject)}</b></li>)}</ul></section>}
    {won.size > 0 && <section><h2>Badges</h2><ul className="medals">{[...won.keys()].map((b) => <li key={b}><Medal id={b} /><b>{badgeById(b)?.name}</b></li>)}</ul></section>}
    {!mine && me && <div className="between"><Report body={{ do: "report-player", name: p.name }} label="Report this player" title={`Report ${p.name}`} reasons={["Offensive name", "Cheating", "Pretending to be someone else"]} /><Go url="/api/player" act={{ do: link.blocked ? "unblock" : "block", name: p.name }} className="plain small">{link.blocked ? "Unblock" : "Block"}</Go></div>}
  </div></div></main>;
}
