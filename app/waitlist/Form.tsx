"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo, send } from "@/components/Bits";
import { Shirt } from "@/components/Shirt";
import { clubById, clubs } from "@/lib/clubs";
type Errors = { username?: string; email?: string; club?: string; form?: string };
export function Form({ invitedBy, source, google, token }: { invitedBy?: string; source?: string; google?: boolean; token?: string }) {
  const router = useRouter();
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [club, setClub] = useState(""), [other, setOther] = useState(""), [trap, setTrap] = useState("");
  const [score, setScore] = useState("");
  useEffect(() => { try { setScore(sessionStorage.getItem("bk_score") ?? ""); } catch {} }, []);
  const [errors, setErrors] = useState<Errors>({}), [busy, setBusy] = useState(false), [free, setFree] = useState<boolean | null>(null);
  const err = (e: Errors) => setErrors((x) => ({ ...x, ...e }));
  useEffect(() => {
    setFree(null);
    if (name.length < 3) return;
    const stop = new AbortController();
    const t = setTimeout(() => fetch(`/api/username?u=${name}`, { signal: stop.signal }).then((r) => r.json()).then((r) => setFree(r.free)).catch(() => {}), 350);
    return () => { clearTimeout(t); stop.abort(); };
  }, [name]);
  const checkName = () => name.length < 3 ? "Use 3 to 12 letters or numbers." : undefined;
  const checkEmail = () => /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : "Enter an email like tobi@gmail.com.";
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const found: Errors = { username: checkName(), club: club ? undefined : "Pick a club.", email: token ? undefined : checkEmail() };
    setErrors(found);
    const first = found.username ? "username" : found.club ? "club-arsenal" : found.email ? "email" : null;
    if (first) return document.getElementById(first)?.focus();
    setBusy(true);
    const r = token ? await send("/api/google/claim", { token, username: name, club, otherClub: other || undefined, ref: invitedBy }) : await send("/api/waitlist", { username: name, email, club, otherClub: other || undefined, ref: invitedBy, source, website: trap });
    if (r.ok && token) return router.replace("/welcome");
    if (r.ok) { try { sessionStorage.setItem("bk_email", email); } catch {} return router.push("/waitlist/sent"); }
    setBusy(false);
    setErrors(r.data.fields ?? { form: r.data.error ?? "Something broke on our side. Tap again in a minute." });
    if (r.data.fields?.username) document.getElementById("username")?.focus();
  }
  return (
    <div className="split pitch">
      <div className="shirt-side">
        <header className="top"><Logo /><Link href="/find">Sign in</Link></header>
        <h1>{score ? `${score} out of 3. Now sign it.` : invitedBy ? `${invitedBy} is in. Are you?` : "You say you know ball?"}</h1>
        <p className="soft balance">Claim your name before someone else wears it.</p>
        <Shirt club={clubById(club || "other")} name={name || "YOU"} className="hero-shirt" />
      </div>
      <main className="form-side white">
        <form onSubmit={submit} noValidate className="stack">
          <div className="field">
            <label className="label" htmlFor="username">Username</label>
            <input id="username" className="input" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={12} value={name} required aria-invalid={!!errors.username} aria-describedby="username-note"
              onChange={(e) => { setName(e.target.value.replace(/[^a-z0-9]/gi, "")); err({ username: undefined }); }} onBlur={() => name && err({ username: checkName() })} />
            <p id="username-note" role="status" className={errors.username || free === false ? "error" : free ? "good" : "small muted"}>
              {errors.username ?? (free === false ? "Someone already wears that name. Try another." : free ? `${name} is free.` : "3 to 12 letters or numbers.")}</p>
          </div>
          <fieldset className="clubs" aria-describedby="club-note">
            <legend className="label" style={{ padding: 0, marginBottom: 9 }}>Your club</legend>
            {clubs.map((c) => <label key={c.id} className="club"><input type="radio" id={`club-${c.id}`} name="club" value={c.id} checked={club === c.id} onChange={() => { setClub(c.id); err({ club: undefined }); }} /><Shirt club={c} outline="#4A4A4A" width={6} />{c.name}</label>)}
          </fieldset>
          {errors.club && <p id="club-note" className="error" role="alert" style={{ marginTop: -12 }}>{errors.club}</p>}
          {club === "other" && <div className="field"><label className="label" htmlFor="other">Which club? <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label><input id="other" className="input" maxLength={40} value={other} onChange={(e) => setOther(e.target.value)} /></div>}
          {!token && <div className="field">
            <label className="label" htmlFor="email">Email</label>
            <input id="email" className="input" type="email" inputMode="email" autoComplete="email" value={email} required aria-invalid={!!errors.email} aria-describedby="email-note"
              onChange={(e) => { setEmail(e.target.value); err({ email: undefined }); }} onBlur={() => email && err({ email: checkEmail() })} />
            <p id="email-note" className={errors.email ? "error" : "small muted balance"} role={errors.email ? "alert" : undefined}>{errors.email ?? "We'll send a link to confirm it's you. We only use it to keep your account safe and send what you ask for."}</p>
          </div>}
          <div className="trap" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label></div>
          {errors.form && <p className="error" role="alert">{errors.form}</p>}
          <button className="btn full" aria-busy={busy}>{busy ? "Claiming your name…" : "Claim my name"}</button>
          {google && !token && <a className="btn line full" style={{ marginTop: -8 }} href="/api/google/start">Use Google instead</a>}
          <p className="small muted" style={{ textAlign: "center", marginTop: -8 }}>Free to play. No betting, no money. By joining you accept the <Link href="/terms">terms</Link> and <Link href="/privacy">privacy policy</Link>.</p>
        </form>
      </main>
    </div>
  );
}
