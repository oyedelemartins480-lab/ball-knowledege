import Link from "next/link";
import { Import } from "@/components/Staff";
import { pool } from "@/lib/db";
import { isAdmin } from "@/lib/http";
import { topics } from "@/lib/topics";
import { Review, type Draft } from "./Review";
export default async function Page({ searchParams }: { searchParams: Promise<{ one?: string }> }) {
  if (!(await isAdmin())) return null;
  const { one } = await searchParams, q = async <T,>(sql: string) => (await pool.query(sql)).rows as T[];
  const [batches, [draft], reported, mix] = await Promise.all([
    q<{ batch: string; n: number }>("select batch, count(*)::int n from app.questions where status = 'draft' and batch is not null group by 1 order by 1"),
    q<Draft>("select id, text, options, correct_option, fact, source_url, difficulty, category, club_id from app.questions where status='draft' and batch is null order by (purpose='signup') desc, difficulty, created_at, id limit 1"),
    q<{ id: string; text: string; status: string; n: number; reasons: string[] }>("select q.id, q.text, q.status, count(*)::int n, array_agg(r.reason) reasons from app.question_reports r join app.questions q on q.id = r.question_id where r.resolved_at is null group by 1,2,3 order by 4 desc limit 30"),
    q<{ category: string; live: number; draft: number }>("select category, count(*) filter (where status='live')::int live, count(*) filter (where status='draft')::int draft from app.questions where purpose = 'game' group by 1 order by 1")]);
  const left = batches.reduce((a, b) => a + b.n, 0);
  return <><h1>Questions</h1><p style={{ margin: "10px 0 18px" }}><Link href="/admin/questions/bank">Search the whole bank</Link></p><Import />
    {reported.length > 0 && <><h2>Reported by players</h2><ul className="rows">{reported.map((r) => <li key={r.id}><Link className="rowlink" href={`/admin/questions/bank?id=${r.id}`}><b>{r.text}</b><span>{r.n} {r.n === 1 ? "report" : "reports"}{r.status === "pulled" ? ", taken down" : ""}: {[...new Set(r.reasons)].slice(0, 3).join("; ")}</span></Link></li>)}</ul></>}
    {batches.length > 0 && <><h2>{left} to check, in {batches.length} batches</h2><p className="muted">Each batch comes from one source page. Open the page, compare, and approve the lot.</p><ul className="rows">{batches.map((b) => <li key={b.batch}><Link className="rowlink" href={`/admin/questions/batch?name=${encodeURIComponent(b.batch)}`}><b>{b.batch}</b><span>{b.n} questions</span></Link></li>)}</ul></>}
    {draft && (one || !batches.length) ? <div style={{ maxWidth: 640 }}><h2>One at a time</h2><Review key={draft.id} draft={draft} back="/admin/questions?one=1" /></div> : draft && <p style={{ marginTop: 20 }}><Link href="/admin/questions?one=1">Check the ones without a batch, one at a time</Link></p>}
    {!draft && !batches.length && <p style={{ margin: "20px 0" }}>Nothing left to check.</p>}
    <h2>What&apos;s in the bank</h2><table style={{ maxWidth: 560 }}><thead><tr><th>Topic</th><th className="num">Live</th><th className="num">To check</th></tr></thead><tbody>{mix.map((c) => <tr key={c.category}><td>{topics.find((t) => t.id === c.category)?.name}</td><td className="num">{c.live}</td><td className="num">{c.draft}</td></tr>)}</tbody></table></>;
}
