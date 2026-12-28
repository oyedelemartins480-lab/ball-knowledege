"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { send } from "@/components/Bits";
import { DeleteMe } from "@/components/MeActions";
import { SchoolFields } from "@/components/SchoolFields";
import { Shirt } from "@/components/Shirt";
import { clubs } from "@/lib/clubs";
type Me = { name: string; guest: boolean; club: string; school: string; hall: string; showName: boolean; under18: boolean | null; reminders: boolean; hour: number };
export function Settings({ me, schools, halls, pushKey }: { me: Me; schools: { id: string; name: string }[]; halls: string[]; pushKey: string }) {
  return <><Profile me={me} schools={schools} halls={halls} />{!me.guest && <Rename name={me.name} />}<Reminders me={me} pushKey={pushKey} /><Feedback />
    <section className="setting"><h2>Your data</h2><p><a href="/api/me/export" style={{ lineHeight: "48px" }}>Download everything we hold on you</a></p>{!me.guest && <form action="/api/signout" method="post"><button className="plain">Sign out</button></form>}<DeleteMe username={me.name} /></section></>;
}
function Saved({ state }: { state: string }) { return state === "saved" ? <p className="good" role="status">Saved.</p> : state ? <p className="error" role="alert">{state}</p> : null; }
function Profile({ me, schools, halls }: { me: Me; schools: { id: string; name: string }[]; halls: string[] }) {
  const router = useRouter(), [club, setClub] = useState(me.club), [school, setSchool] = useState(me.school), [hall, setHall] = useState(me.hall), [show, setShow] = useState(me.showName), [state, setState] = useState("");
  return <form className="setting stack" onSubmit={async (e) => { e.preventDefault(); const r = await send("/api/player", { do: "profile", club, school: school || null, hall: hall || null, showName: show }); setState(r.ok ? "saved" : r.data.error); if (r.ok) router.refresh(); }}>
    <h2>Your profile</h2>
    <fieldset className="clubs"><legend className="label" style={{ padding: 0, marginBottom: 9 }}>Club</legend>{clubs.map((c) => <label key={c.id} className="club"><input type="radio" name="club" checked={club === c.id} onChange={() => setClub(c.id)} /><Shirt club={c} outline="#4A4A4A" width={6} />{c.name}</label>)}</fieldset>
    <SchoolFields schools={schools} halls={halls} school={school} hall={hall} setSchool={setSchool} setHall={setHall} />
    {me.under18 === false && <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /><span><b>Show my name on public tables</b><span className="muted">Turn it off and you show as a hidden player.</span></span></label>}
    <Saved state={state} /><button className="btn">Save my profile</button></form>;
}
function Rename({ name }: { name: string }) {
  const router = useRouter(), [v, set] = useState(name), [state, setState] = useState("");
  return <form className="setting field" onSubmit={async (e) => { e.preventDefault(); if (v.length < 3) return setState("Use 3 to 12 letters or numbers."); const r = await send("/api/player", { do: "rename", name: v }); setState(r.ok ? "saved" : r.data.error); if (r.ok) router.refresh(); }}><h2>Your name</h2><label className="label" htmlFor="rename">Username</label><div className="linkrow"><input id="rename" className="input" maxLength={12} autoCapitalize="none" spellCheck={false} value={v} onChange={(e) => { set(e.target.value.replace(/[^a-z0-9]/gi, "")); setState(""); }} /><button className="btn line">Change</button></div><p className="small muted">Twice a month at most. Your old name goes back in the pot.</p><Saved state={state} /></form>;
}
function Reminders({ me, pushKey }: { me: Me; pushKey: string }) {
  const [on, setOn] = useState(me.reminders), [hour, setHour] = useState(me.hour), [state, setState] = useState(""), [can, setCan] = useState(true);
  useEffect(() => { setCan("serviceWorker" in navigator && "PushManager" in window && "Notification" in window); }, []);
  async function save(next: boolean, h: number) {
    setState("");
    if (next) {
      try {
        if ((await Notification.requestPermission()) !== "granted") return setState("Your browser is blocking notifications. Allow them for this site, then try again.");
        const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
        const s = (await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKey })).toJSON();
        const r = await send("/api/player", { do: "subscribe", endpoint: s.endpoint, p256dh: s.keys?.p256dh, auth: s.keys?.auth });
        if (!r.ok) return setState(r.data.error);
      } catch { return setState("This phone couldn't turn on reminders. Try from Chrome, or add the app to your home screen first."); }
    }
    const r = await send("/api/player", { do: "reminders", on: next, hour: h });
    if (r.ok) { setOn(next); setHour(h); setState("saved"); } else setState(r.data.error);
  }
  return <section className="setting stack" id="reminders" style={{ gap: 12 }}><h2>Reminders</h2>
    {can ? <><label className="check"><input type="checkbox" checked={on} onChange={(e) => save(e.target.checked, hour)} /><span><b>Remind me to play the daily</b><span className="muted">One a day at most, and only if you haven&apos;t played. Never late at night.</span></span></label>
      {on && <label className="field"><span className="label">Around what time?</span><select className="input" value={hour} onChange={(e) => save(true, Number(e.target.value))}>{Array.from({ length: 16 }, (_, i) => i + 7).map((h) => <option key={h} value={h}>{h > 12 ? h - 12 : h}{h >= 12 ? "pm" : "am"}</option>)}</select></label>}</>
      : <p>This browser can&apos;t show reminders. On an iPhone, tap Share, then Add to Home Screen, and open the app from there.</p>}<Saved state={state} /></section>;
}
function Feedback() {
  const [v, set] = useState(""), [state, setState] = useState("");
  return <form className="setting field" onSubmit={async (e) => { e.preventDefault(); if (v.trim().length < 5) return setState("Tell us a little more."); const r = await send("/api/player", { do: "message", kind: "feedback", body: v }); setState(r.ok ? "Got it. A person reads every one." : r.data.error); if (r.ok) set(""); }}><h2>Tell us something</h2><label className="label" htmlFor="fb">What broke, or what&apos;s missing?</label><textarea id="fb" className="input" maxLength={1000} value={v} onChange={(e) => { set(e.target.value); setState(""); }} />{state && <p role="status">{state}</p>}<button className="btn line">Send it</button></form>;
}
