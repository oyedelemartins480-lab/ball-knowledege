import Link from "next/link";
import { getPlayer } from "@/lib/players";
import { goat, rankProgress, tiers } from "@/lib/score";
import { isGoat } from "@/lib/tables";
export const metadata = { title: "The rank ladder" };
export default async function Page() {
  const me = await getPlayer(), r = rankProgress(me?.xp ?? 0), top = me ? await isGoat(me) : false;
  return <main><section className="wrap pagehead"><h1>{top ? goat.name : r.now.name}.</h1><p className="soft">{r.next ? `${r.left.toLocaleString("en-NG")} XP to ${r.next.name}.` : "Top of the XP ladder."}</p></section><div className="white sheetup"><div className="narrow page"><ol className="ladder">
    <li className={top ? "me" : ""}><i style={{ background: goat.colour }} /><b>{goat.name}</b><span className="muted">Top 100 by rating</span></li>
    {[...tiers].reverse().map((t) => <li key={t.id} className={!top && t.id === r.now.id ? "me" : (me?.xp ?? 0) < t.xp ? "ahead" : ""}><i style={{ background: t.colour }} /><b>{t.name}</b><span className="muted">{t.xp.toLocaleString("en-NG")} XP</span></li>)}</ol>
    <p className="muted" style={{ marginTop: 20 }}>XP comes from every game and never expires. Your rating only moves in quick play and Showdowns. {me && me.rated_games < 10 ? `Play ${10 - me.rated_games} more of those to get a place on the rating table.` : ""}</p><p><Link href="/how-it-works" style={{ lineHeight: "48px" }}>How XP and ratings work</Link></p></div></div></main>;
}
