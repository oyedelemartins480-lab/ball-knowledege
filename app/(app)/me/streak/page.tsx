import { redirect } from "next/navigation";
import { getPlayer } from "@/lib/players";
import { liveStreak, streakMilestones } from "@/lib/score";
import { calendar } from "@/lib/tables";
import { lagosDay } from "@/lib/time";
export const metadata = { title: "My streak" };
export default async function Page() {
  const me = await getPlayer(); if (!me) redirect("/find");
  const streak = liveStreak({ streak: me.streak, longest: me.longest_streak, last: me.last_day, freezes: me.freezes }, lagosDay()), days = await calendar(me.id), next = streakMilestones.find((m) => m > streak);
  const label: Record<string, string> = { played: "played", frozen: "saved by a freeze", missed: "not played", later: "still to come" };
  return <main><section className="wrap pagehead"><p className="display huge">{streak}</p><p className="soft" style={{ fontSize: 20 }}>{streak === 1 ? "day" : "days"} in a row. {next ? `${next - streak} more to reach ${next}.` : ""}</p></section><div className="white sheetup"><div className="narrow page">
    <ol className="calendar" aria-label="The last five weeks">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <li key={d + i} aria-hidden="true" className="dow">{d}</li>)}{days.map((d) => <li key={d.day} className={`${d.state}${d.today ? " today" : ""}`} aria-label={`${d.day}, ${label[d.state]}`}>{Number(d.day.slice(8))}</li>)}</ol>
    <dl className="facts"><div><dt>Longest streak</dt><dd>{me.longest_streak} days</dd></div><div><dt>Streak freeze</dt><dd>{me.freezes ? "One ready" : "None"}</dd></div></dl>
    <p className="muted" style={{ marginTop: 16 }}>Any game keeps your streak. Every fifth day in a row earns a freeze, which covers one missed day by itself. You can hold one at a time, and you can&apos;t buy them.</p></div></div></main>;
}
