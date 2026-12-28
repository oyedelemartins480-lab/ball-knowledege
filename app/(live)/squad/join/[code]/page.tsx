import Link from "next/link";
import { Go } from "@/components/Client";
import { getPlayer } from "@/lib/players";
import { squadByCode, squadMembers, squadSize } from "@/lib/squads";
export const metadata = { title: "Join a squad", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const s = await squadByCode((await params).code), me = await getPlayer();
  if (!s) return <main className="narrow center"><h1>That squad has closed.</h1><Link className="btn" href="/squad">Start your own</Link></main>;
  const m = await squadMembers(s.id);
  return <main className="narrow center"><p className="soft">You&apos;re invited to</p><h1>{s.name}</h1><p className="soft balance">{m.length} of {squadSize} in: {m.map((x) => x.name).join(", ")}.</p>{!me || me.guest ? <><Link className="btn full" href="/waitlist">Claim my name to join</Link><p className="soft small">Then open this link again.</p></> : <Go url="/api/player" act={{ do: "squad-join", code: s.code }} to="/squad" className="btn full">Join the squad</Go>}</main>;
}
