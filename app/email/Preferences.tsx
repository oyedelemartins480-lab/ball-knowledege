"use client";
import { useState } from "react";
import { send } from "@/components/Bits";
const all = [["launch", "When we open", "One email on launch day."], ["cup", "Cup nights", "One reminder on the day of a cup."], ["friends", "Friends who join", "When your first and third friends join."]] as const;
type P = { launch: boolean; cup: boolean; friends: boolean };
export function Preferences({ token, start }: { token?: string; start: P }) {
  const [p, set] = useState(start), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const save = async (next: P, done: string) => { if (busy) return; setBusy(true); set(next); const r = await send("/api/preferences", { token, ...next }); setBusy(false); setMsg(r.ok ? done : r.data.error); };
  return <>
    <div style={{ marginTop: 24 }}>{all.map(([k, t, d]) => <label key={k} className="check"><input type="checkbox" checked={p[k]} onChange={(e) => { set({ ...p, [k]: e.target.checked }); setMsg(""); }} /><span><b>{t}</b><span className="muted">{d}</span></span></label>)}</div>
    <button className="btn full" style={{ marginTop: 26 }} aria-busy={busy} onClick={() => save(p, "Saved.")}>Save my choices</button>
    <button className="plain full" style={{ marginTop: 8 }} onClick={() => save({ launch: false, cup: false, friends: false }, "Done. We won't send you these emails again.")}>Stop all emails</button>
    <p role="status" style={{ minHeight: 26, marginTop: 8, textAlign: "center", fontWeight: 700, color: "var(--pitch)" }}>{msg}</p>
  </>;
}
