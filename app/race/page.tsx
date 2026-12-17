import Link from "next/link";
import { Logo } from "@/components/Bits";
import { Share } from "@/components/MeActions";
import { Shirt } from "@/components/Shirt";
import { raceMinimum, site } from "@/lib/config";
import { sessionId } from "@/lib/http";
import { clubStanding, getEntry, race } from "@/lib/waitlist";
export const metadata = { title: "The fanbase race" };
export default async function Race() {
  const me = await getEntry(await sessionId());
  const mine = me?.confirmed_at ? await clubStanding(me.club_id) : null;
  const { open, total, rows } = mine ?? (await race());
  const top = Math.max(1, rows[0].count);
  return (
    <div style={{ background: "#0B5A3C", color: "#fff", minHeight: "100dvh" }}><div style={{ maxWidth: 640, margin: "0 auto" }}>
      <header className="top" style={{ paddingInline: 20 }}><Logo /></header>
      <main>
        <div style={{ padding: "6px 20px 0" }}><h1>The fanbase race</h1><p className="soft" style={{ marginTop: 12, fontSize: 18 }}>{open ? `One name, one step. It ends when we open on ${site.openDay}.` : `The race starts when ${raceMinimum} fans have claimed a name. ${raceMinimum - total} to go.`}</p></div>
        <ol className={`lanes${open ? "" : " waiting"}`}>{rows.map(({ club, count }, i) => (
          <li key={club.id} className={`lane${club.id === me?.club_id ? " me" : ""}`}>
            {open && <span className="display">{i + 1}</span>}<span className="name">{club.name}</span>
            <span className="track"><span style={{ position: "absolute", bottom: 0, left: open ? `calc((100% - 46px) * ${count / top})` : 0 }}><Shirt club={club} outline="#06291B" width={5} /></span></span>
            {open && <span className="n">{count}</span>}
          </li>))}</ol>
        <div className="stack" style={{ padding: "28px 20px 44px", gap: 18 }}>
          {me?.confirmed_at && mine ? <>
            <h2 className="big" style={{ fontSize: 44 }}>{!open ? `Get ${mine.club.plural} off the line first.` : mine.above ? `${mine.club.plural} need ${mine.needed} more to pass ${mine.above.plural}.` : `${mine.club.plural} lead. Keep it that way.`}</h2>
            <Share link={`${site.url}/i/${me.username.toLowerCase()}`} username={me.username.toLowerCase()} label="Call up my fanbase" text={`${mine.club.plural} need you in the fanbase race.`} />
          </> : <><h2 className="big" style={{ fontSize: 44 }}>Your club needs your name.</h2><Link className="btn" href="/waitlist">Claim my name</Link></>}
        </div>
      </main>
    </div></div>
  );
}
