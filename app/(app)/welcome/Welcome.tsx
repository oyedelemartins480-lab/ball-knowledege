"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/components/Bits";
import { SchoolFields } from "@/components/SchoolFields";
export function Welcome({ schools, halls, start }: { schools: { id: string; name: string }[]; halls: string[]; start: { under18: boolean | null; school: string; hall: string } }) {
  const router = useRouter(), [under18, setAge] = useState(start.under18), [school, setSchool] = useState(start.school), [hall, setHall] = useState(start.hall), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  return <form className="stack" onSubmit={async (e) => {
    e.preventDefault(); if (busy) return;
    if (under18 === null) return setError("Pick your age first.");
    setBusy(true); const r = await send("/api/player", { do: "welcome", under18, school: school || null, hall: hall || null });
    if (r.ok) router.push("/home"); else { setBusy(false); setError(r.data.error); }
  }}>
    <fieldset className="choices across"><legend className="label">How old are you?</legend><label><input type="radio" name="age" checked={under18 === false} onChange={() => { setAge(false); setError(""); }} />18 or older</label><label><input type="radio" name="age" checked={under18 === true} onChange={() => { setAge(true); setError(""); }} />Under 18</label></fieldset>
    {under18 && <p className="muted small" style={{ marginTop: -10 }}>You can play everything. We hide your name on public tables and keep your profile private.</p>}
    <SchoolFields schools={schools} halls={halls} school={school} hall={hall} setSchool={setSchool} setHall={setHall} />
    {error && <p className="error" role="alert">{error}</p>}
    <button className="btn full" aria-busy={busy}>{busy ? "Saving…" : "Get on the pitch"}</button></form>;
}
