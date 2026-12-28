import { redirect } from "next/navigation";
import { Certificate } from "@/components/Awards";
import { Go, ShareCard } from "@/components/Client";
import { site } from "@/lib/config";
import { getPlayer } from "@/lib/players";
import { levels } from "@/lib/score";
import { degreesOf } from "@/lib/tables";
import { degreeTitle, topicById } from "@/lib/topics";
export const metadata = { title: "My degrees" };
export default async function Page() {
  const me = await getPlayer(); if (!me) redirect("/find");
  const all = await degreesOf(me.id), [pinLevel, pinSubject] = (me.pinned_degree ?? "").split(":"), title = pinSubject && degreeTitle(Number(pinLevel), pinSubject);
  return <main><section className="wrap pagehead"><h1>Your degrees.</h1><p className="soft">Every right answer counts, in every game.</p></section><div className="white sheetup"><div className="wrap grid2">
    <section>{title ? <><Certificate name={me.name} title={title} subject={pinSubject} level={Number(pinLevel)} /><div style={{ marginTop: 14 }}><ShareCard text={`${me.name}, ${title}. Earned, not bought.`} link={me.guest ? site.url : `${site.url}/u/${me.name.toLowerCase()}`} kind="degree">Share my certificate</ShareCard></div></> : <p>Your first Certificate needs 25 right answers in one topic. {all[0] ? `You're closest in ${topicById(all[0].subject).name}, with ${all[0].correct}.` : "Play a game to start."}</p>}</section>
    <section><ul className="study">{all.map((d) => { const next = levels[d.level], accuracy = d.answered ? Math.round((100 * d.correct) / d.answered) : 0; return <li key={d.subject}><div className="between"><b>{d.level ? degreeTitle(d.level, d.subject) : topicById(d.subject).name}</b>{d.level > 0 && (d.subject === pinSubject ? <small>On your profile</small> : <Go url="/api/player" act={{ do: "pin", subject: d.subject }} className="plain small">Pin this</Go>)}</div>
      {next && <><div className="bar"><i style={{ transform: `scaleX(${Math.min(1, d.correct / next.correct)})` }} /></div><p className="muted small">{next.name}: {d.correct} of {next.correct} right{next.accuracy ? `, ${accuracy}% of the ${next.accuracy}% accuracy needed` : ""}{next.hard ? `, ${d.hard} of ${next.hard} hard ones` : ""}</p></>}</li>; })}</ul></section>
  </div></div></main>;
}
