"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Message, send } from "@/components/Bits";
export default function Sent() {
  const [email, setEmail] = useState(""), [note, setNote] = useState("");
  useEffect(() => { try { setEmail(sessionStorage.getItem("bk_email") ?? ""); } catch {} }, []);
  return (
    <Message title="Check your email.">
      <p className="soft balance">We sent a link{email && <> to <b style={{ color: "#fff", wordBreak: "break-word" }}>{email}</b></>}. Tap it within 48 hours and the name is yours.</p>
      <p className="soft balance">Nothing there? Look in spam or promotions.</p>
      {email && <button className="btn" onClick={async () => { const r = await send("/api/login", { email }); setNote(r.ok ? "If it hasn't arrived in five minutes, check the address." : r.data.error); }}>Send it again</button>}
      <p role="status" className="soft small" style={{ minHeight: 24 }}>{note}</p>
      <Link href="/waitlist">Use a different email</Link>
    </Message>
  );
}
