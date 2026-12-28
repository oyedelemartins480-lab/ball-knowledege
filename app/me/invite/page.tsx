import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Bits";
import { Beta, CopyLink, DeleteMe, Share } from "@/components/MeActions";
import { EmptyShirt, Shirt } from "@/components/Shirt";
import { clubById } from "@/lib/clubs";
import { displayUrl, site } from "@/lib/config";
import { canPlay } from "@/lib/settings";
import { sessionId } from "@/lib/http";
import { clubStanding, friendsOf, getEntry } from "@/lib/waitlist";
export const metadata = { title: "Invite friends", robots: { index: false } };
const nth = (n: number) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th");
export default async function Me() {
  const me = await getEntry(await sessionId());
  if (!me?.confirmed_at) redirect("/find");
  const [friends, standing] = await Promise.all([friendsOf(me.id), clubStanding(me.club_id)]);
  const open = await canPlay();
  const link = `${site.url}/i/${me.username.toLowerCase()}`, left = 3 - friends.length;
  return (
    <div className="pitch">
      <header className="narrow top"><Logo href={open ? "/home" : "/"} />{open && <Link href="/me">Back to me</Link>}</header>
      <main>
        <section className="narrow" style={{ textAlign: "center" }}><h1 style={{ overflowWrap: "anywhere" }}>{me.username} is yours.</h1><p className="soft balance" style={{ margin: "10px 0 20px", fontSize: 18 }}>{open ? "Bring your people. Your club needs the numbers." : "We're holding it until we open."}</p><Shirt club={clubById(me.club_id)} name={me.username} className="hero-shirt" /></section>
        <div className="white"><div className="narrow mine">
          <Share link={link} username={me.username.toLowerCase()} text="My name is on the shirt. Is yours still free?" />
          <CopyLink link={link} shown={`${displayUrl}/i/${me.username.toLowerCase()}`} />
          <h2 className="big">{left > 0 ? `${["", "One", "Two", "Three"][left]} more for the Recruiter badge` : "Recruiter badge earned"}</h2>
          <p className="muted" style={{ marginTop: 6 }}>{left > 0 ? "Three friends who join from your link unlock it." : `${friends.length} friends have joined from your link.`}</p>
          <ul className="slots">{[0, 1, 2].map((i) => friends[i] ? <li key={i}><Shirt club={clubById(friends[i].club_id)} outline="#06291B" width={4} />{friends[i].username}</li> : <li key={i} className="muted" style={{ fontWeight: 400 }}><EmptyShirt />Open</li>)}</ul>
          <dl className="facts">
            {!open && <div><dt className="muted">Your badge</dt><dd>Founding Fan</dd></div>}
            <div><dt className="muted">Your fanbase</dt><dd><Link href="/race">{me.club_id === "other" ? me.other_club ?? "Other club" : clubById(me.club_id).name}{standing.open && me.club_id !== "other" ? `, ${nth(standing.place)}` : ""}</Link></dd></div>
          </dl>
          {!open && <><h2 className="big">Play before everyone</h2><p className="muted" style={{ margin: "6px 0 16px" }}>We&apos;re testing with 50 to 100 people first. Expect bugs. Tell us about them.</p><Beta asked={me.beta_requested} /></>}
          <div style={{ marginTop: 34, display: "flex", flexDirection: "column", alignItems: "flex-start" }}><Link href="/email" style={{ lineHeight: "48px" }}>Choose which emails I get</Link>{!open && <DeleteMe username={me.username} />}</div>
        </div></div>
      </main>
    </div>
  );
}
