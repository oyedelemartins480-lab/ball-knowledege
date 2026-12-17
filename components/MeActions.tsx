"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "./Bits";
export function Share({ link, username, label = "Share my shirt on WhatsApp", text }: { link: string; username: string; label?: string; text: string }) {
  const [busy, setBusy] = useState(false);
  return <button className="btn full" aria-busy={busy} onClick={async () => {
    const wa = () => { window.location.href = `https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`; };
    if (busy || !navigator.canShare) return wa();
    setBusy(true);
    try { // Phones can share the picture itself, ready for WhatsApp status.
      const file = new File([await (await fetch(`/card/status/${username}`)).blob()], "my-shirt.png", { type: "image/png" });
      if (!navigator.canShare({ files: [file] })) return wa();
      await navigator.share({ files: [file], text: `${text} ${link}` });
    } catch (e) { if ((e as Error).name !== "AbortError") wa(); } finally { setBusy(false); }
  }}>{busy ? "Getting your shirt…" : label}</button>;
}
export function CopyLink({ link, shown }: { link: string; shown: string }) {
  const [done, setDone] = useState(false);
  return <div className="field" style={{ marginTop: 22 }}><label className="label" htmlFor="link">Your link</label><div className="linkrow">
    <input id="link" className="input" readOnly value={shown} onFocus={(e) => e.target.select()} />
    <button className="btn line" onClick={async () => { try { await navigator.clipboard.writeText(link); setDone(true); setTimeout(() => setDone(false), 2500); } catch { document.getElementById("link")?.focus(); } }}><span role="status">{done ? "Copied" : "Copy"}</span></button></div></div>;
}
export function Beta({ asked }: { asked: boolean }) {
  const [on, setOn] = useState(asked), [error, setError] = useState("");
  return on ? <p role="status" style={{ fontWeight: 700 }}>You&apos;re on the test list. We&apos;ll email you if you get a seat.</p>
    : <><button className="btn line full" onClick={async () => { const r = await send("/api/beta"); if (r.ok) setOn(true); else setError(r.data.error); }}>Ask for a test seat</button>{error && <p className="error" role="alert">{error}</p>}</>;
}
export function DeleteMe({ username }: { username: string }) {
  const router = useRouter();
  const [sure, setSure] = useState(false), [error, setError] = useState("");
  if (!sure) return <button className="plain" onClick={() => setSure(true)}>Delete my details</button>;
  return <div className="stack" style={{ gap: 12, marginTop: 8 }}><p><b>Delete your email, club and the name {username}?</b> Someone else can then claim it. You can&apos;t undo this.</p>
    <button className="btn line full" style={{ borderColor: "#B3131B", color: "#B3131B" }} onClick={async () => { const r = await send("/api/me", {}, "DELETE"); if (r.ok) router.replace("/"); else setError(r.data.error); }}>Delete my details</button>
    <button className="plain" onClick={() => setSure(false)}>Keep my name</button>{error && <p className="error" role="alert">{error}</p>}</div>;
}
