import Link from "next/link";
import { pool } from "@/lib/db";
import { isAdmin } from "@/lib/http";
import { topicById } from "@/lib/topics";
import { Review, type Draft } from "../Review";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; id?: string }> }) {
  if (!(await isAdmin())) return null;
  const { q = "", status = "", id } = await searchParams;
  if (id && /^[0-9a-f-]{36}$/.test(id)) {
    const [one, reports] = await Promise.all([pool.query<Draft & { status: string; times_shown: number; times_correct: number; reviewed_by: string | null }>("select id, text, options, correct_option, fact, source_url, difficulty, category, club_id, status, times_shown, times_correct, reviewed_by from app.questions where id = $1", [id]), pool.query("select reason, created_at from app.question_reports where question_id = $1 and resolved_at is null order by id", [id])]);
    const d = one.rows[0]; if (!d) return <p>That question is gone.</p>;
    return <div style={{ maxWidth: 640 }}><h1>Edit question</h1><p className="muted" style={{ marginTop: 10 }}>{d.status === "live" ? "Live" : d.status === "draft" ? "Not checked yet" : "Taken down"}. {d.times_shown ? `Shown ${d.times_shown} times, ${Math.round((100 * d.times_correct) / d.times_shown)}% right. ` : ""}{d.reviewed_by && `Last checked by ${d.reviewed_by}.`}</p>{reports.rows.map((r, i) => <p key={i} className="nudge" style={{ marginTop: 10 }}>{r.reason}</p>)}<p className="muted small" style={{ marginTop: 12 }}>Approving puts it live and closes its reports. Rejecting takes it down.</p><Review draft={d} back="/admin/questions/bank" /></div>;
  }
  const rows = (await pool.query("select id, text, category, status, difficulty, times_shown, times_correct from app.questions where ($1 = '' or text ilike '%' || $1 || '%' or array_to_string(options, ' ') ilike '%' || $1 || '%') and ($2 = '' or status = $2) order by times_shown desc, text limit 60", [q.slice(0, 60), status])).rows;
  return <><h1>The bank</h1><form className="inline" style={{ margin: "14px 0" }}><label>Search<input className="input" name="q" defaultValue={q} /></label><label>Status<select className="input" name="status" defaultValue={status}><option value="">All</option><option value="live">Live</option><option value="draft">To check</option><option value="pulled">Taken down</option></select></label><button className="btn line small-btn">Search</button></form>
    <ul className="rows">{rows.map((r) => <li key={r.id}><Link className="rowlink" href={`/admin/questions/bank?id=${r.id}`}><b>{r.text}</b><span>{topicById(r.category).name}, {["easy", "medium", "hard"][r.difficulty - 1]}, {{ live: "live", draft: "to check", pulled: "taken down" }[r.status as "live"]}{r.times_shown ? `, ${Math.round((100 * r.times_correct) / r.times_shown)}% right` : ""}</span></Link></li>)}</ul>{rows.length === 60 && <p className="muted">Showing the first 60. Search to narrow it down.</p>}</>;
}
