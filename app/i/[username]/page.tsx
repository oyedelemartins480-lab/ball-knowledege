import type { Metadata } from "next";
import Link from "next/link";
import { Message } from "@/components/Bits";
import { Shirt } from "@/components/Shirt";
import { clubById } from "@/lib/clubs";
import { publicEntry } from "@/lib/waitlist";
type P = { params: Promise<{ username: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const e = await publicEntry((await params).username);
  if (!e) return { title: "Claim your name" };
  const title = `${e.username}'s name is taken. Is yours?`;
  return { title, robots: { index: false }, openGraph: { title, description: "Claim your name before someone else wears it.", images: [{ url: `/card/link/${e.username}`, width: 1200, height: 630 }] } };
}
export default async function Invite({ params }: P) {
  const e = await publicEntry((await params).username);
  if (!e) return <Message title="That name is still free."><p className="soft">Nobody wears it yet. You could.</p><Link className="btn" href="/waitlist">Claim my name</Link></Message>;
  return <Message title={`${e.username}'s name is taken. Is yours?`}><Shirt club={clubById(e.club_id)} name={e.username} className="hero-shirt" /><Link className="btn full" href={`/waitlist?ref=${e.username}`}>Claim my name</Link><p className="soft small">Free to play. No betting, no money.</p></Message>;
}
