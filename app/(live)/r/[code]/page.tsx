import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Room } from "@/components/game/Room";
import { site } from "@/lib/config";
import { gameByCode } from "@/lib/game";
import { getPlayer } from "@/lib/players";
import { isRoom } from "@/lib/score";
import { topicById } from "@/lib/topics";
type P = { params: Promise<{ code: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const g = await gameByCode((await params).code).catch(() => null);
  if (!g || !isRoom(g.kind)) return { title: "Room" };
  const title = `Room ${g.code}: come and prove you know ball`;
  return { title, robots: { index: false }, openGraph: { title, description: `${topicById(g.topic).name}. Ten questions, 15 seconds each. Free to play.`, images: [{ url: `/card/room/${g.code}`, width: 1200, height: 630 }] } };
}
export default async function Page({ params }: P) {
  const { code } = await params, g = await gameByCode(code), me = await getPlayer();
  if (!g) return <main className="narrow center"><h1>That room is gone.</h1><p className="soft">Check the code with whoever sent it, or play today&apos;s five.</p><Link className="btn" href="/daily">Play today&apos;s five</Link></main>;
  if (!isRoom(g.kind)) redirect(`/g/${g.code}`);
  return <Room code={g.code} base={site.url} guest={me?.guest ?? true} name={me?.name ?? ""} club={me?.club_id ?? "other"} />;
}
