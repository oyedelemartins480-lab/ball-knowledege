"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { send } from "./Bits";
/** A staff action. Anything that reaches players asks once more before it runs. */
export function Do({ act, children, confirm, className = "btn line small-btn" }: { act: Record<string, unknown>; children: React.ReactNode; confirm?: string; className?: string }) {
  const router = useRouter(), [state, set] = useState<"" | "sure" | "busy">(""), [said, setSaid] = useState("");
  const run = async () => { set("busy"); const r = await send("/api/admin/do", act); set(""); setSaid(r.ok ? r.data.said ?? "" : r.data.error); if (r.ok) router.refresh(); };
  return <span className="do">{state === "sure" ? <><b>{confirm}</b> <button className="btn small-btn" onClick={run}>Yes</button> <button className="plain" onClick={() => set("")}>No</button></> : <button className={className} aria-busy={state === "busy"} onClick={() => (confirm ? set("sure") : run())}>{children}</button>}{said && <span role="status"> {said}</span>}</span>;
}
export function Fields({ act, fields, button, confirm }: { act: Record<string, unknown>; fields: { name: string; label: string; number?: boolean; value?: string }[]; button: string; confirm?: string }) {
  const [v, set] = useState<Record<string, string>>(Object.fromEntries(fields.map((f) => [f.name, f.value ?? ""])));
  return <div className="inline">{fields.map((f) => <label key={f.name}>{f.label}<input className="input" inputMode={f.number ? "numeric" : undefined} value={v[f.name]} onChange={(e) => set({ ...v, [f.name]: e.target.value })} /></label>)}<Do act={{ ...act, ...Object.fromEntries(fields.map((f) => [f.name, f.number ? Number(v[f.name]) : v[f.name]])) }} confirm={confirm}>{button}</Do></div>;
}
export function NewEvent({ topics }: { topics: { id: string; name: string }[] }) {
  const [name, setName] = useState(""), [blurb, setBlurb] = useState(""), [topic, setTopic] = useState("mixed"), [times, setTimes] = useState<string[]>([""]);
  // The date boxes are read as Lagos time, wherever the person filling them in is.
  const act = { do: "event", name, blurb, topic, times: times.filter(Boolean).map((t) => new Date(`${t}:00+01:00`).toISOString()) };
  return <div className="stack review" style={{ gap: 12, maxWidth: 480 }}><label>Name<input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="The Ball Knowledge Cup" /></label><label>One line about it<input className="input" value={blurb} onChange={(e) => setBlurb(e.target.value)} /></label><label>Questions<select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>{topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>{times.map((t, i) => <label key={i}>Kick-off {i + 1}, Lagos time<input className="input" type="datetime-local" value={t} onChange={(e) => setTimes(times.map((x, n) => (n === i ? e.target.value : x)))} /></label>)}<button type="button" className="plain" onClick={() => setTimes([...times, ""])}>Add another kick-off</button><Do act={act} className="btn">Schedule it</Do></div>;
}
export function Import() {
  const router = useRouter(), [said, setSaid] = useState("");
  return <div className="field"><label className="label" htmlFor="file">Upload a question file (.json)</label><input id="file" type="file" accept=".json,application/json" onChange={async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    let rows: unknown[]; try { rows = JSON.parse(await file.text()); if (!Array.isArray(rows)) throw 0; } catch { return setSaid("That isn't a question file."); }
    let added = 0, repeated = 0; const bad: string[] = [];
    for (let i = 0; i < rows.length; i += 100) { setSaid(`Uploading ${i} of ${rows.length}…`); const r = await send("/api/admin/import", rows.slice(i, i + 100)); if (!r.ok) return setSaid(r.data.error ?? "The upload stopped. Try the same file again: repeats are skipped."); added += r.data.added; repeated += r.data.repeated; bad.push(...r.data.bad); }
    setSaid(`${added} added to check, ${repeated} already here, ${bad.length} rejected. ${bad.slice(0, 5).join(" ")}`); router.refresh();
  }} />{said && <p role="status">{said}</p>}</div>;
}
export type BatchQuestion = { id: string; text: string; right: string; wrong: string[]; fact: string | null; source_url: string };
/** Check a whole source page against its questions in one go. Untick anything you're not sure of. */
export function Batch({ name, questions }: { name: string; questions: BatchQuestion[] }) {
  const [off, setOff] = useState<string[]>([]), [who, setWho] = useState("");
  useEffect(() => { try { setWho(localStorage.getItem("bk_reviewer") ?? ""); } catch {} }, []);
  const ids = questions.filter((q) => !off.includes(q.id)).map((q) => q.id);
  return <div className="stack" style={{ gap: 0 }}><label className="field" style={{ maxWidth: 320, marginBottom: 14 }}><span className="label">Your name</span><input className="input" value={who} onChange={(e) => { setWho(e.target.value); try { localStorage.setItem("bk_reviewer", e.target.value); } catch {} }} /></label>
    {questions.map((q) => <label key={q.id} className="check"><input type="checkbox" checked={!off.includes(q.id)} onChange={() => setOff(off.includes(q.id) ? off.filter((x) => x !== q.id) : [...off, q.id])} /><span><span>{q.text}</span><b className="good" style={{ fontSize: 17 }}>{q.right}</b><span className="muted small">Not: {q.wrong.join(", ")}{q.fact ? `. ${q.fact}` : ""}</span></span></label>)}
    <div style={{ position: "sticky", bottom: 0, background: "#fff", padding: "14px 0" }}><Do act={{ do: "approve-batch", batch: name, reviewer: who, ids }} className="btn">Approve these {ids.length}</Do></div></div>;
}
