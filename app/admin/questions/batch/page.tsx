import Link from "next/link";
import { Batch, type BatchQuestion } from "@/components/Staff";
import { pool } from "@/lib/db";
import { isAdmin } from "@/lib/http";
export default async function Page({ searchParams }: { searchParams: Promise<{ name?: string }> }) {
  if (!(await isAdmin())) return null;
  const { name = "" } = await searchParams;
  const list = (await pool.query<{ id: string; text: string; options: string[]; correct_option: number; fact: string | null; source_url: string }>("select id, text, options, correct_option, fact, source_url from app.questions where status = 'draft' and batch = $1 order by text limit 100", [name])).rows;
  const questions: BatchQuestion[] = list.map((q) => ({ id: q.id, text: q.text, right: q.options[q.correct_option - 1], wrong: q.options.filter((_, i) => i !== q.correct_option - 1), fact: q.fact, source_url: q.source_url }));
  const links = [...new Set(list.map((q) => q.source_url))];
  return <><h1>{name}</h1>{links.map((l) => <p key={l} style={{ marginTop: 8 }}><a href={l} target="_blank" rel="noreferrer" style={{ overflowWrap: "anywhere" }}>{decodeURIComponent(l.split("/").pop() ?? l).replaceAll("_", " ")}</a></p>)}<div style={{ marginTop: 20, maxWidth: 720 }}>{questions.length ? <Batch key={name + questions.length} name={name} questions={questions} /> : <p>This batch is done.</p>}</div><p><Link href="/admin/questions">Back to questions</Link></p></>;
}
