import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Bits";
import { pool } from "@/lib/db";
import { isAdmin } from "@/lib/http";
import { Review, type Draft } from "./Review";
export const metadata = { title: "Check questions", robots: { index: false } };
export default async function Page() {
  if (!(await isAdmin())) redirect("/admin");
  const [{ rows: [draft] }, { rows: [n] }] = await Promise.all([
    pool.query<Draft>("select id, text, options, correct_option, fact, source_url, difficulty from app.questions where status='draft' order by (purpose='signup') desc, difficulty, created_at, id limit 1"),
    pool.query("select count(*) filter (where status='draft')::int draft, count(*) filter (where status='live')::int live from app.questions"),
  ]);
  return <><header className="pitch"><div className="narrow text top"><Logo /></div></header><main className="narrow text page prose"><h1>Check questions</h1>
    <p className="muted" style={{ marginTop: 10 }}>{n.draft} to check, {n.live} live.</p>
    {draft ? <Review key={draft.id} draft={draft} /> : <p style={{ margin: "20px 0" }}>Nothing left to check.</p>}
    <p style={{ marginTop: 26 }}><Link href="/admin">Back to the waitlist</Link></p></main></>;
}
