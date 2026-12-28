"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/components/Bits";
export function StartSquad() {
  const router = useRouter(), [name, set] = useState(""), [error, setError] = useState("");
  return <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (name.trim().length < 3) return setError("Use at least 3 letters or numbers."); const r = await send("/api/player", { do: "squad-create", name: name.trim() }); if (r.ok) router.refresh(); else setError(r.data.error); }}><div className="field"><label className="label" htmlFor="sq">Squad name</label><input id="sq" className="input" maxLength={20} value={name} aria-invalid={!!error} onChange={(e) => { set(e.target.value.replace(/[^a-z0-9 ]/gi, "")); setError(""); }} />{error && <p className="error" role="alert">{error}</p>}</div><button className="btn full">Start the squad</button><p className="muted">Joining a friend&apos;s squad? Open the link they sent you.</p></form>;
}
