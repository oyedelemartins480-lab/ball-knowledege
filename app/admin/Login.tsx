"use client";
import { useState } from "react";
import { send } from "@/components/Bits";
export function Login() {
  const [password, set] = useState(""), [error, setError] = useState("");
  return <form className="stack" style={{ marginTop: 20 }} onSubmit={async (e) => { e.preventDefault(); const r = await send("/api/admin/login", { password }); if (r.ok) location.reload(); else setError(r.data.error); }}>
    <div className="field"><label className="label" htmlFor="pw">Password</label><input id="pw" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => { set(e.target.value); setError(""); }} />{error && <p className="error" role="alert">{error}</p>}</div><button className="btn">Sign in</button></form>;
}
