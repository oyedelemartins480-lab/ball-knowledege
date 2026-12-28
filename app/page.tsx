import Link from "next/link";
import { Logo } from "@/components/Bits";
import { Quiz } from "@/components/Quiz";
import { Shirt } from "@/components/Shirt";
import { clubs } from "@/lib/clubs";
import { site } from "@/lib/config";
import { nextSlots } from "@/lib/game";
import { settings } from "@/lib/settings";
import { clock, zone } from "@/lib/time";
export const dynamic = "force-dynamic"; // the page changes when we open
const faq = [
  ["Is it free?", "Yes. Playing costs nothing, and you can't buy a title."],
  ["Is it betting?", "No. There is no money, no staking and no cash prizes."],
  ["Do I need to download an app?", "No. It opens in your browser from a link."],
  ["Can I play if I'm under 18?", "Yes. We hide your name on public tables by default and show you no ads."],
];
export default async function Landing() {
  const [{ open }, slots] = await Promise.all([settings(), nextSlots(1).catch(() => [])]), cup = slots.find((s) => s.event);
  const button = open ? ["/home", "Play now"] : ["/waitlist", "Claim my name"];
  return (
    <>
      <div className="pitch nighthero">
        <header className="wrap top"><Logo /><nav className="topright"><Link href="/how-it-works" className="wide">How it works</Link><Link href={open ? "/home" : "/waitlist"}>{open ? "Play now" : "Claim your name"}</Link></nav></header>
        <main className="wrap hero">
          <div><h1>You say you know ball? Prove&nbsp;it.</h1><p className="soft">Three questions. No sign-up. See what you score, then {open ? "play for real" : "claim your name"}.</p></div>
          <Quiz open={open} />
        </main>
      </div>
      <section className="wrap band two">
        <div><h2 className="big">Study your club. Get the certificate.</h2><p className="lead muted">Every right answer counts towards a degree in your topic. Start with a Certificate, then a B.Sc., then an M.Sc. You earn it by knowing ball. You can&apos;t buy it.</p></div>
        <figure className="cert"><div><span className="muted">This is to certify that</span><span className="display who">Tobi</span><span className="muted">has been awarded the degree of</span><span className="display what">B.Sc. Arsenal Studies</span><span style={{ maxWidth: "28ch" }}>for 100 correct answers, and for never once blaming the referee.</span><Shirt club={clubs[0]} outline="#0B5A3C" width={5} /></div></figure>
      </section>
      <section className="pitch"><div className="wrap band">
        <h2 className="big">{open ? "Carry your club." : "Which fanbase shows up first?"}</h2><p className="lead soft">{open ? "Every game you play counts for your club. The table starts again every Monday." : "Every name on the waitlist counts for a club. The race runs until we open."}</p>
        <ul className="lineup">{clubs.map((c) => <li key={c.id}><Shirt club={c} outline="#06291B" width={4} />{c.name}</li>)}</ul>
        <p style={{ marginTop: 26 }}><Link href={open ? "/tables?t=clubs" : "/race"} style={{ fontWeight: 700, lineHeight: "44px" }}>{open ? "See Club Wars" : "See the fanbase race"}</Link></p>
      </div></section>
      <section className="cup"><div className="wrap two">{cup ? <><p className="display date">{cup.at.toLocaleDateString("en-GB", { timeZone: zone, day: "numeric", month: "numeric" })}</p><div><h2 className="big">{cup.event!.name}</h2><p className="lead">First kick-off at {clock(cup.at)}. Rooms of up to 100, ten questions, one podium. Play it and you get the Cup Player badge.</p></div></>
        : <><p className="display date">8pm</p><div><h2 className="big">Every night, the same time.</h2><p className="lead">Showdowns kick off at 8pm and 10pm, Lagos time. Rooms of up to 100, ten questions, one podium.</p></div></>}</div></section>
      <section className="wrap band two start">
        <div><h2 className="big">A person checks every question.</h2><p className="lead muted">Wrong answer key? Report it in one tap. Three reports and the question comes down until we&apos;ve checked it again.</p></div>
        <div>{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>
      <footer className="pitch"><div className="wrap band last" style={{ paddingBottom: 36 }}>
        <h2 className="big">Your name is still free. Maybe.</h2><Link className="btn" href={button[0]}>{button[1]}</Link>
        <nav className="foot" aria-label="Footer"><Link href="/how-it-works">How it works</Link><Link href="/about">About</Link><Link href="/ambassadors">Ambassadors</Link><Link href="/help">Help</Link><Link href="/rules">Rules</Link><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/find">Sign in</Link>{site.xHandle && <a href={`https://x.com/${site.xHandle}`}>X</a>}<a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a></nav>
      </div></footer>
    </>
  );
}
