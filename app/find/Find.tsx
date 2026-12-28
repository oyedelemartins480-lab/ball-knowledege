"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Message, send } from "@/components/Bits";
export function Find({ googleOn }: { googleOn: boolean }) {
  const expired = useSearchParams().get("why") === "expired";
  const [email, setEmail] = useState(""), [error, setError] = useState(""), [sent, setSent] = useState(false), [busy, setBusy] = useState(false);
  const google = useSearchParams().get("why") === "google";
  if (sent) return <Message title="Check your email."><p className="soft balance">If that address is on the list, a new link is on its way.</p></Message>;
  return (
    <Message title={expired ? "That link has expired." : google ? "Google didn't let us in." : "Sign in."}>
      <p className="soft balance">{google ? "Try again, or use your email instead." : "Type the email you signed up with and we'll send you a link."}</p>
      <form noValidate className="stack" style={{ gap: 12, textAlign: "left" }} onSubmit={async (e) => {
        e.preventDefault(); if (busy) return; setBusy(true);
        const r = await send("/api/login", { email }); setBusy(false);
        if (r.ok) setSent(true); else setError(r.data.error ?? "Something broke on our side. Tap again.");
      }}>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" className="input" style={{ color: "#06291B" }} type="email" inputMode="email" autoComplete="email" value={email} aria-invalid={!!error} onChange={(e) => { setEmail(e.target.value); setError(""); }} />
        {error && <p role="alert" style={{ fontWeight: 700 }}>{error}</p>}
        <button className="btn full" aria-busy={busy}>{busy ? "Sending…" : "Send me a link"}</button>
      </form>
      {googleOn && <a className="btn line full" href="/api/google/start">Continue with Google</a>}
      <p><Link href="/waitlist">I haven&apos;t claimed a name yet</Link></p>
    </Message>
  );
}
