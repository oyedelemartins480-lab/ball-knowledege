"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { send } from "@/components/Bits";
import { clubs } from "@/lib/clubs";
import { categories } from "@/lib/topics";
export type Draft = { id: string; text: string; options: string[]; correct_option: number; fact: string | null; source_url: string; difficulty: number; category: string; club_id: string | null };
export function Review({ draft, back }: { draft: Draft; back?: string }) {
  const router = useRouter();
  const [q, set] = useState(draft), [who, setWho] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { try { setWho(localStorage.getItem("bk_reviewer") ?? ""); } catch {} }, []);
  async function go(action: "approve" | "reject") {
    if (busy) return; setBusy(true); setError("");
    try { localStorage.setItem("bk_reviewer", who); } catch {}
    const r = await send("/api/admin/questions", { id: q.id, action, reviewer: who, text: q.text, options: q.options, correct: q.correct_option, fact: q.fact ?? "", category: q.category, club: q.club_id, difficulty: q.difficulty, source: q.source_url });
    setBusy(false);
    if (r.ok) { if (back) router.push(back); router.refresh(); } else setError(r.data.error ?? "That didn't save. Try again.");
  }
  return <div className="stack review" style={{ gap: 16, marginTop: 20 }}>
    <label>Your name<input className="input" value={who} onChange={(e) => setWho(e.target.value)} /></label>
    <label>Question<textarea className="input" value={q.text} onChange={(e) => set({ ...q, text: e.target.value })} /></label>
    <fieldset className="stack" style={{ gap: 8, border: 0, padding: 0, margin: 0 }}><legend className="label" style={{ marginBottom: 6 }}>Options. The dot marks the right answer</legend>
      {q.options.map((o, i) => <div key={i} className="opt"><input type="radio" name="correct" aria-label={`Option ${i + 1} is right`} checked={q.correct_option === i + 1} onChange={() => set({ ...q, correct_option: i + 1 })} /><input className="input" aria-label={`Option ${i + 1}`} value={o} onChange={(e) => set({ ...q, options: q.options.map((x, n) => (n === i ? e.target.value : x)) })} /></div>)}</fieldset>
    <label>Shown after the answer<textarea className="input" maxLength={160} value={q.fact ?? ""} onChange={(e) => set({ ...q, fact: e.target.value })} /></label>
    <div className="linkrow"><label style={{ flex: 1 }}>Topic<select className="input" value={q.category} onChange={(e) => set({ ...q, category: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label style={{ flex: 1 }}>Difficulty<select className="input" value={q.difficulty} onChange={(e) => set({ ...q, difficulty: Number(e.target.value) })}><option value={1}>Easy</option><option value={2}>Medium</option><option value={3}>Hard</option></select></label></div>
    <label>Club it&apos;s about<select className="input" value={q.club_id ?? ""} onChange={(e) => set({ ...q, club_id: e.target.value || null })}><option value="">None</option>{clubs.filter((c) => c.id !== "other").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <label>Source link<input className="input" value={q.source_url} onChange={(e) => set({ ...q, source_url: e.target.value })} /></label>
    <p><a href={q.source_url} target="_blank" rel="noreferrer" style={{ overflowWrap: "anywhere" }}>Check it against the source</a></p>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button className="btn" aria-busy={busy} onClick={() => go("approve")}>Approve</button><button className="btn line" onClick={() => go("reject")}>Reject</button></div>
  </div>;
}
