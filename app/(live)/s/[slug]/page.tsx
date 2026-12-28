import type { Metadata } from "next";
import Link from "next/link";
import { Go } from "@/components/Client";
import { Shirt } from "@/components/Shirt";
import { clubById } from "@/lib/clubs";
import { grid } from "@/lib/score";
import { resultBySlug } from "@/lib/tables";
type P = { params: Promise<{ slug: string }> };
const say = (r: NonNullable<Awaited<ReturnType<typeof resultBySlug>>>) => r.place && r.field && r.field > 1 && r.kind !== "daily" ? `${r.name} came ${r.place === 1 ? "first" : `number ${r.place}`} of ${r.field}.` : `${r.name} got ${r.correct} out of ${r.total}.`;
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params, r = await resultBySlug(slug).catch(() => null); if (!r) return { title: "Result" };
  return { title: say(r), robots: { index: false }, openGraph: { title: say(r), description: "Three questions, no sign-up. See what you score.", images: [{ url: `/card/resultlink/${slug}`, width: 1200, height: 630 }] } };
}
export default async function Page({ params }: P) {
  const r = await resultBySlug((await params).slug);
  if (!r) return <main className="narrow center"><h1>That result is gone.</h1><Link className="btn" href="/daily">Play today&apos;s five</Link></main>;
  return <main className="narrow center"><Shirt club={clubById(r.club)} name={r.name.slice(0, 12)} className="hero-shirt" /><h1>{say(r)}</h1><p className="gridmarks">{grid(r.marks ?? [])}</p><p className="soft">What would you get?</p><Go act={{ do: "daily" }} to="/g/CODE" className="btn full">Play today&apos;s five</Go></main>;
}
