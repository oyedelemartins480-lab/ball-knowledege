"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { send } from "@/components/Bits";
export type Draft = { id: string; text: string; options: string[]; correct_option: number; fact: string | null; source_url: string; difficulty: number };
export function Review({ draft }: { draft: Draft }) {
  const router = useRouter();
  const [q, set] = useState(draft), [who, setWho] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { try { setWho(localStorage.getItem("bk_reviewer") ?? ""); } catch {} }, []);
  async function go(action: "approve" | "reject") {
    if (busy) return; setBusy(true); setError("");
    try { localStorage.setItem("bk_reviewer", who); } catch {}
    const r = await send("/api/admin/questions", { id: q.id, action, reviewer: who, text: q.text, options: q.options, correct: q.correct_option, fact: q.fact ?? "" });
    setBusy(false);
    if (r.ok) router.refresh(); else setError(r.data.error ?? "That didn't save. Try again.");
  }
  return <div className="stack review" style={{ gap: 16, marginTop: 20 }}>
    <label>Your name<input className="input" value={who} onChange={(e) => setWho(e.target.value)} /></label>
    <label>Question ({["easy", "medium", "hard"][q.difficulty - 1]})<textarea className="input" value={q.text} onChange={(e) => set({ ...q, text: e.target.value })} /></label>
    <fieldset className="stack" style={{ gap: 8, border: 0, padding: 0, margin: 0 }}><legend className="label" style={{ marginBottom: 6 }}>Options. The dot marks the right answer</legend>
      {q.options.map((o, i) => <div key={i} className="opt"><input type="radio" name="correct" aria-label={`Option ${i + 1} is right`} checked={q.correct_option === i + 1} onChange={() => set({ ...q, correct_option: i + 1 })} /><input className="input" aria-label={`Option ${i + 1}`} value={o} onChange={(e) => set({ ...q, options: q.options.map((x, n) => (n === i ? e.target.value : x)) })} /></div>)}</fieldset>
    <label>Shown after the answer<textarea className="input" maxLength={160} value={q.fact ?? ""} onChange={(e) => set({ ...q, fact: e.target.value })} /></label>
    <p><a href={q.source_url} target="_blank" rel="noreferrer" style={{ overflowWrap: "anywhere" }}>Check it against the source</a></p>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button className="btn" aria-busy={busy} onClick={() => go("approve")}>Approve</button><button className="btn line" onClick={() => go("reject")}>Reject</button></div>
  </div>;
}
