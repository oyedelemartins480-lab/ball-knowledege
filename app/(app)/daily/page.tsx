import Link from "next/link";
import { redirect } from "next/navigation";
import { Go } from "@/components/Client";
import { pool } from "@/lib/db";
import { getPlayer } from "@/lib/players";
import { dayName, lagosDay } from "@/lib/time";
export const metadata = { title: "Daily Ball Check" };
export default async function Daily() {
  const me = await getPlayer();
  const played = me && (await pool.query("select g.code from app.game_players gp join app.games g on g.id = gp.game_id where g.kind = 'daily' and g.day = $2 and gp.player_id = $1", [me.id, lagosDay()])).rows[0];
  if (played) redirect(`/g/${played.code}`);
  return <main className="narrow center"><p className="soft">{dayName(new Date())}</p><h1>Five questions. One try.</h1><p className="soft balance">Everyone gets the same five today. You have 15 seconds for each, and faster answers score more.</p><Go act={{ do: "daily" }} to="/g/CODE" className="btn full">Start the clock</Go><Link href="/how-it-works">How scoring works</Link></main>;
}
