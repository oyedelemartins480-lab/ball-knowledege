import type { Metadata } from "next";
import Link from "next/link";
import { Copy, Go, ShareCard } from "@/components/Client";
import { Standings } from "@/components/game/Room";
import { Shirt } from "@/components/Shirt";
import { clubById } from "@/lib/clubs";
import { site } from "@/lib/config";
import { pool } from "@/lib/db";
import { gameByCode, result } from "@/lib/game";
import { getPlayer } from "@/lib/players";
import { topicById } from "@/lib/topics";
type P = { params: Promise<{ code: string }> };
const load = async (code: string) => {
  const g = await gameByCode(code); if (!g || g.kind !== "challenge" || g.status !== "playing") return null;
  const by = (await pool.query("select p.id, p.name, p.club_id, gp.correct, gp.score from app.game_players gp join app.players p on p.id = gp.player_id where gp.game_id = $1 and gp.player_id = $2", [g.id, g.host_id])).rows[0];
  return by ? { g, by, total: g.question_ids.length, topic: topicById(g.topic).name } : null;
};
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = await load((await params).code).catch(() => null); if (!c) return { title: "Challenge" };
  const title = `${c.by.name} got ${c.by.correct} out of ${c.total}. Think you know more?`;
  return { title, robots: { index: false }, openGraph: { title, description: "Same questions, same clock. Free to play.", images: [{ url: `/card/challenge/${c.g.code}`, width: 1200, height: 630 }] } };
}
export default async function Page({ params }: P) {
  const c = await load((await params).code), me = await getPlayer();
  if (!c) return <main className="narrow center"><h1>This challenge is gone.</h1><p className="soft">Today&apos;s five questions are still up.</p><Link className="btn" href="/daily">Play today&apos;s five</Link></main>;
  const r = await result(c.g, me), mine = me?.id === c.by.id, link = `${site.url}/c/${c.g.code}`, done = r?.table.some((x) => x.me);
  return <main className="narrow center"><Shirt club={clubById(c.by.club_id)} name={c.by.name.slice(0, 12)} className="hero-shirt" />
    <h1>{mine ? "Who's brave enough?" : `${c.by.name} got ${c.by.correct} out of ${c.total}.`}</h1><p className="soft balance">{mine ? `You got ${c.by.correct} out of ${c.total}. Send this to someone who thinks they know more.` : done ? "Here's how it stands." : `${c.topic === "Mixed bag" ? "Mixed questions" : c.topic}. Same questions, same 15 seconds each. Think you know more?`}</p>
    {mine ? <><ShareCard image={`/card/challenge/${c.g.code}`} text={`I got ${c.by.correct}/${c.total}${c.topic === "Mixed bag" ? "" : ` on ${c.topic}`}. Think you know more?`} link={link} kind="challenge">Send the challenge</ShareCard><Copy text={link} /></> : done ? <Go act={{ do: "challenge-from", code: c.g.code }} to="/c/CODE" className="btn full">Pass it on</Go> : <Go act={{ do: "challenge", code: c.g.code }} to="/g/CODE" className="btn full">Take the challenge</Go>}
    {r && r.table.length > 1 && <Standings rows={r.table.slice(0, 10)} me={null} />}</main>;
}
