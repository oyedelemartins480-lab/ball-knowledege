import Link from "next/link";
import { redirect } from "next/navigation";
import { Report } from "@/components/Client";
import { review } from "@/lib/game";
import { getPlayer } from "@/lib/players";
import { isRoom } from "@/lib/score";
export const metadata = { title: "The answers", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params, me = await getPlayer(), r = me && await review(code, me);
  if (!r) redirect("/home");
  return <main><section className="narrow pagehead"><h1>The answers.</h1><p className="soft">{r.seat.correct} right out of {r.items.length}.</p></section><div className="white sheetup"><div className="narrow page"><ol className="review-list">{r.items.map((q) => <li key={q.id}>
    <h2>{q.text}</h2><p className={q.correct ? "good" : ""}><b>{q.right}</b>{q.correct && `, +${q.points} in ${((q.ms ?? 0) / 1000).toFixed(1)}s`}</p>{!q.correct && <p className="muted">{q.mine ? `You said ${q.mine}.` : "You ran out of time."}</p>}{q.fact && <p>{q.fact}</p>}
    <div className="between"><a className="small" href={q.source} target="_blank" rel="noreferrer">Source</a><Report body={{ do: "report-question", question: q.id }} label="Report this question" title="What's wrong with it?" reasons={["The answer is wrong", "It's out of date", "Two answers could be right", "A spelling mistake"]} /></div></li>)}</ol>
    <Link className="btn full" href={`/${isRoom(r.game.kind) ? "r" : "g"}/${r.game.code}`}>Back to my result</Link></div></div></main>;
}
