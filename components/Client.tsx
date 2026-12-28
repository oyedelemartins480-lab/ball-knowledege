"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { send } from "./Bits";

const tabs = [["/home", "Home"], ["/play", "Play"], ["/tables", "Tables"], ["/me", "Me"]] as const;
export function Tabs() {
  const path = usePathname();
  const on = (href: string) => path === href || path.startsWith(href + "/") || (href === "/play" && /^\/(showdowns|daily|cup)/.test(path)) || (href === "/me" && /^\/(settings|squad|notices)/.test(path));
  return <nav className="tabs" aria-label="Main">{tabs.map(([href, label]) => <Link key={href} href={href} aria-current={on(href) ? "page" : undefined}><Icon name={label} />{label}</Link>)}</nav>;
}
const paths: Record<string, string> = {
  Home: "M4 11 12 4l8 7v9h-5v-6H9v6H4z", Play: "M7 4.5v15l12-7.5z", Tables: "M4 20V11h4v9zM10 20V4h4v16zM16 20v-6h4v6z", Me: "M8 3.5c2.6 1.6 5.4 1.6 8 0L21 7l-2 5-2-1v9.5H7V11l-2 1-2-5z",
};
const Icon = ({ name }: { name: string }) => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>;

type Act = { do: string; [k: string]: unknown };
/** Starts something on the server, then goes there. */
export function Go({ act, to, children, className = "btn", url = "/api/play", busyText = "One second…" }: { act: Act; to?: string; children: React.ReactNode; className?: string; url?: string; busyText?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  return <>
    <button className={className} aria-busy={busy} onClick={async () => {
      if (busy) return; setBusy(true); setError("");
      const r = await send(url, act);
      if (r.ok) { if (to) return router.push(to.replace("CODE", r.data.code ?? "")); setBusy(false); return router.refresh(); }
      setBusy(false);
      if (r.status === 401) return router.push("/find");
      setError(r.data.error === "suspended" ? "Your account is suspended. Open Me to see why." : r.data.error ?? "Something broke on our side. Tap again.");
    }}>{busy ? busyText : children}</button>
    {error && <p className="error" role="alert">{error}</p>}
  </>;
}
export function JoinCode() {
  const router = useRouter();
  const [code, set] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  return <form className="field" onSubmit={async (e) => {
    e.preventDefault(); if (busy) return;
    if (code.length < 5) return setError("Room codes have five letters or numbers.");
    setBusy(true); const r = await send("/api/play", { do: "join", code });
    if (r.ok) return router.push(`/r/${r.data.code}`);
    setBusy(false); setError(r.data.error);
  }}>
    <label className="label" htmlFor="code">Join with a code</label>
    <div className="linkrow"><input id="code" className="input code" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={5} value={code} aria-invalid={!!error} onChange={(e) => { set(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")); setError(""); }} /><button className="btn line" aria-busy={busy}>Join</button></div>
    {error && <p className="error" role="alert">{error}</p>}
  </form>;
}
/** Counts down to a moment, by the server's clock. */
export function Countdown({ to, now, done = "Now" }: { to: number; now: number; done?: string }) {
  const router = useRouter(), offset = useRef(0), [left, setLeft] = useState(to - now);
  useEffect(() => {
    offset.current = now - Date.now();
    const t = setInterval(() => setLeft(to - Date.now() - offset.current), 1000);
    return () => clearInterval(t);
  }, [to, now]);
  const over = left <= 0;
  useEffect(() => { if (over) router.refresh(); }, [over, router]);
  if (over) return <>{done}</>;
  const s = Math.ceil(left / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = (x: number) => String(x).padStart(2, "0");
  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{h > 23 ? `${Math.floor(h / 24)}d ${h % 24}h` : h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`}</span>;
}
/** A report or a longer choice, from the bottom of the screen. */
export function Sheet({ label, title, className = "plain", children }: { label: React.ReactNode; title: string; className?: string; children: React.ReactNode | (() => React.ReactNode) }) {
  const box = useRef<HTMLDialogElement>(null);
  return <><button type="button" className={className} onClick={() => box.current?.showModal()}>{label}</button>
    <dialog ref={box} className="sheet" aria-label={title} onClick={(e) => { if (e.target === box.current) box.current?.close(); }}><div className="stack" style={{ gap: 14 }}><h2>{title}</h2>{typeof children === "function" ? children() : children}<button type="button" className="plain" onClick={() => box.current?.close()}>Close</button></div></dialog></>;
}
export function Report({ body, reasons, label, title }: { body: Act; reasons: string[]; label: string; title: string }) {
  const [reason, set] = useState(""), [note, setNote] = useState(""), [state, setState] = useState<"" | "done" | string>("");
  return <Sheet label={label} title={title} className="plain small">{() => state === "done" ? <p role="status">Thanks. A person will look at it.</p> : <>
    <fieldset className="choices">{reasons.map((r) => <label key={r}><input type="radio" name="reason" checked={reason === r} onChange={() => set(r)} />{r}</label>)}</fieldset>
    <label className="field"><span className="label">Anything to add? <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></span><textarea className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></label>
    {state && <p className="error" role="alert">{state}</p>}
    <button className="btn" onClick={async () => { if (!reason) return setState("Pick a reason."); const r = await send("/api/player", { ...body, reason: note ? `${reason}: ${note}` : reason }); setState(r.ok ? "done" : r.data.error); }}>Send report</button></>}</Sheet>;
}
/** Shares a picture where the phone allows it, and falls back to WhatsApp with the link. */
export function ShareCard({ image, text, link, kind, children, className = "btn full" }: { image?: string; text: string; link: string; kind: string; children: React.ReactNode; className?: string }) {
  const [busy, setBusy] = useState(false);
  return <button className={className} aria-busy={busy} onClick={async () => {
    if (busy) return;
    send("/api/player", { do: "shared", kind });
    const wa = () => { window.location.href = `https://wa.me/?text=${encodeURIComponent(`${text}\n${link}`)}`; };
    if (!navigator.share) return wa();
    setBusy(true);
    try {
      const file = image ? new File([await (await fetch(image)).blob()], "ball-knowledge.png", { type: "image/png" }) : null;
      await navigator.share(file && navigator.canShare?.({ files: [file] }) ? { files: [file], text: `${text}\n${link}` } : { text, url: link });
    } catch (e) { if ((e as Error).name !== "AbortError") wa(); } finally { setBusy(false); }
  }}>{busy ? "Getting your card…" : children}</button>;
}
export function Copy({ text, label = "Copy link" }: { text: string; label?: string }) {
  const [done, set] = useState(false);
  return <button className="btn line" onClick={async () => { try { await navigator.clipboard.writeText(text); set(true); setTimeout(() => set(false), 2500); } catch {} }}><span role="status">{done ? "Copied" : label}</span></button>;
}
export function ReadNotices() { useEffect(() => { send("/api/player", { do: "read-notices" }); }, []); return null; }
/** Registers the offline page and tells an open tab when a new version is ready. */
export function Pwa() {
  useEffect(() => { if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  return null;
}
