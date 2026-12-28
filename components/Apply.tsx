"use client";
import { useState } from "react";
import { send } from "./Bits";
export function Apply({ kind, fields, button }: { kind: "ambassador" | "creator"; fields: string[]; button: string }) {
  const [v, set] = useState<Record<string, string>>({}), [contact, setContact] = useState(""), [state, setState] = useState("");
  if (state === "done") return <p role="status" style={{ marginTop: 24 }}><b>Got it.</b> We read every one and reply if it&apos;s a fit.</p>;
  return <form className="stack" style={{ marginTop: 24, maxWidth: 480 }} onSubmit={async (e) => { e.preventDefault(); if (fields.some((f) => !v[f]?.trim()) || !contact.trim()) return setState("Fill in every box so we can reply."); const r = await send("/api/player", { do: "message", kind, contact, body: fields.map((f) => `${f}: ${v[f]}`).join("\n").slice(0, 1000) }); setState(r.ok ? "done" : r.data.error); }}>
    {fields.map((f, i) => <div className="field" key={f}><label className="label" htmlFor={`f${i}`}>{f}</label><input id={`f${i}`} className="input" maxLength={200} value={v[f] ?? ""} onChange={(e) => { set({ ...v, [f]: e.target.value }); setState(""); }} /></div>)}
    <div className="field"><label className="label" htmlFor="contact">Email or WhatsApp number</label><input id="contact" className="input" maxLength={120} value={contact} onChange={(e) => { setContact(e.target.value); setState(""); }} /></div>{state && <p className="error" role="alert">{state}</p>}<button className="btn">{button}</button></form>;
}
