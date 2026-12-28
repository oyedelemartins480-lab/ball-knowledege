import Link from "next/link";
import { Countdown, Go } from "@/components/Client";
import { Backdrop } from "@/components/game/Stage";
import { Marks } from "@/components/game/Question";
import { Shirt } from "@/components/Shirt";
import { clubById } from "@/lib/clubs";
import { pool } from "@/lib/db";
import { doorsOpen, nextSlots } from "@/lib/game";
import { getPlayer } from "@/lib/players";
import { settleWaiting } from "@/lib/rewards";
import { goat, liveStreak, rankProgress } from "@/lib/score";
import { clubWars, isGoat } from "@/lib/tables";
import { addDays, clock, lagosDay, lagosTime } from "@/lib/time";
import { pinned, topicById } from "@/lib/topics";
export const metadata = { title: "Home" };
export default async function Home() {
  let me = await getPlayer();
  if (me && (await settleWaiting(me))) me = await (await import("@/lib/players")).playerById(me.id);
  const today = lagosDay(), now = Date.now();
  const [daily, slots, wars, top] = await Promise.all([
    me ? pool.query("select gp.correct, gp.finished_at, g.code, (select array_agg(case when a.pick is null then null else a.correct end order by a.n) from app.answers a where a.game_id = g.id and a.player_id = gp.player_id) marks from app.game_players gp join app.games g on g.id = gp.game_id where g.kind = 'daily' and g.day = $2 and gp.player_id = $1", [me.id, today]).then((r) => r.rows[0]) : undefined,
    nextSlots(2), clubWars(me), me ? isGoat(me) : false]);
  const rank = rankProgress(me?.xp ?? 0), streak = me ? liveStreak({ streak: me.streak, longest: me.longest_streak, last: me.last_day, freezes: me.freezes }, today) : 0;
  const slot = slots[0], place = wars.findIndex((w) => w.me), mine = wars[place], title = me && pinned(me.pinned_degree);
  return <main>
    <Backdrop club={me?.club_id ?? "other"} className="homestage"><div className="wrap homehead">
      <div><h1>{me && !me.guest ? me.name : "Matchday."}</h1><p className="soft">{title ?? (top ? goat.name : me ? rank.now.name : "Five questions. Same for everyone. One try.")}</p>
        {me && <dl className="trio"><div><dd className="display">{streak}</dd><dt>day streak</dt></div><div><dd className="display">{me.xp.toLocaleString("en-NG")}</dd><dt>XP</dt></div>{me.rated_games > 0 && <div><dd className="display">{me.rating}</dd><dt>rating</dt></div>}</dl>}</div>
      {me && !me.guest && <Shirt club={clubById(me.club_id)} name={me.name} className="headshirt" />}
    </div></Backdrop>
    <div className="white sheetup"><div className="wrap grid2">
      <section className="ticket">
        <h2 className="display">Daily Ball Check</h2>
        {daily?.finished_at ? <><p>You got {daily.correct} out of 5. New questions in <Countdown to={+lagosTime(addDays(today, 1), 0)} now={now} />.</p><Marks marks={daily.marks ?? []} total={5} /><Link className="btn line full" href={`/g/${daily.code}`}>See my result</Link></>
          : <><p>{streak > 1 && me?.last_day !== today ? `Keep your ${streak}-day streak. ` : ""}Five questions, 15 seconds each. Everyone gets the same ones.</p>{daily ? <Link className="btn full" href={`/g/${daily.code}`}>Finish today&apos;s five</Link> : <Go act={{ do: "daily" }} to="/g/CODE" className="btn full">Play today&apos;s five</Go>}</>}
      </section>
      <section className="ticket pinkish">
        <h2 className="display">{slot.event ? slot.event.name : "Showdown"} at {clock(slot.at)}</h2>
        <p>{+slot.at - now < doorsOpen ? "Doors are open. " : <>Kick-off in <Countdown to={+slot.at} now={now} />. </>}Ten questions, up to 100 players, one podium.{slot.players > 1 ? ` ${slot.players} players are in.` : ""}</p>
        {+slot.at - now < doorsOpen ? <Go act={{ do: "showdown", at: slot.at.toISOString() }} to="/r/CODE" className="btn dark full">Take my seat</Go> : <Link className="btn dark full" href="/showdowns">See all kick-offs</Link>}
      </section>
      <section><h2>Play now</h2><ul className="rows"><li><Go act={{ do: "quick" }} to="/r/CODE" className="rowlink"><b>Quick play</b><span>Live against whoever is around</span></Go></li><li><Link className="rowlink" href="/play/new"><b>Private room</b><span>You and your people, up to 100</span></Link></li><li><Link className="rowlink" href="/play#topics"><b>Practise a topic</b><span>{topicById("club-arsenal").name}, World Cup, Super Eagles and more</span></Link></li></ul></section>
      <section><h2>Where you stand</h2>
        <div className="bar tall"><i style={{ transform: `scaleX(${rank.share})` }} /></div><p className="muted">{rank.next ? `${rank.now.name}. ${rank.left.toLocaleString("en-NG")} XP to ${rank.next.name}.` : "Legend. There's only GOAT above you."}</p>
        {mine && <p style={{ marginTop: 12 }}><Link href="/tables?t=clubs"><b>{mine.value === null ? `${mine.club.plural} need ${Math.max(1, 3 - mine.players)} more ${mine.players === 2 ? "player" : "players"} to enter Club Wars.` : place === 0 ? `${mine.club.plural} lead Club Wars.` : `${mine.club.plural} are ${place + 1}${["", "st", "nd", "rd"][place + 1] ?? "th"} in Club Wars. Carry them.`}</b></Link></p>}
        {me?.guest && <p className="nudge" style={{ marginTop: 16 }}>You&apos;re playing as {me.name}. <Link href="/waitlist"><b>Claim your own name</b></Link> to keep your points.</p>}
        {me && !me.guest && me.under_18 === null && <p className="nudge" style={{ marginTop: 16 }}><Link href="/welcome"><b>Add your school and age</b></Link> to show up on the tables.</p>}</section>
    </div></div>
  </main>;
}
