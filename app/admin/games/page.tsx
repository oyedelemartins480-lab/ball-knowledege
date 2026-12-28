import { Do, Fields, NewEvent } from "@/components/Staff";
import { pool } from "@/lib/db";
import { isAdmin } from "@/lib/http";
import { planDays } from "@/lib/staff";
import { dateTime, lagosDay } from "@/lib/time";
import { topicById, topics } from "@/lib/topics";
export default async function Page() {
  if (!(await isAdmin())) return null;
  const [rooms, events, plan] = await Promise.all([
    pool.query("select g.code, g.kind, g.status, g.topic, g.created_at, count(gp.player_id) filter (where gp.left_at is null)::int n from app.games g left join app.game_players gp on gp.game_id = g.id where g.status in ('lobby','playing') and g.kind in ('private','public','showdown') group by g.id order by g.created_at desc limit 40").then((r) => r.rows),
    pool.query("select id, name, slug, topic, slots from app.events order by slots[1] desc limit 20").then((r) => r.rows), planDays(7).catch(() => null)]);
  const ids = plan?.flatMap((p) => p.ids) ?? [], qs = new Map((await pool.query("select id, text, options[correct_option] answer from app.questions where id = any($1::uuid[])", [ids])).rows.map((r) => [r.id, r]));
  return <><h1>Games</h1><h2>Rooms right now</h2>{rooms.length ? <div className="scroll"><table><thead><tr><th>Room</th><th>Kind</th><th>Topic</th><th className="num">Players</th><th>State</th></tr></thead><tbody>{rooms.map((r) => <tr key={r.code}><td><b>{r.code}</b></td><td>{r.kind}</td><td>{topicById(r.topic).name}</td><td className="num">{r.n}</td><td>{r.status === "lobby" ? "waiting" : "playing"}</td></tr>)}</tbody></table></div> : <p>No rooms are open.</p>}
    <p style={{ marginTop: 14 }}>Cancel a room if something goes wrong. Nobody loses anything.</p><Fields act={{ do: "void" }} fields={[{ name: "code", label: "Room code" }, { name: "reason", label: "What players will read" }]} button="Cancel the room" confirm="Cancel this room?" />
    <h2>Cups and events</h2><p className="muted">Showdowns run every night at 8pm and 10pm by themselves. Add an event for match days: it shows on the front page, and playing it earns the Cup Player badge.</p>
    {events.map((e) => <p key={e.id} className="between slot"><span><b>{e.name}</b><br /><span className="muted">{e.slots.map((s: Date) => dateTime(s)).join(", ")}</span></span><Do act={{ do: "event-delete", id: e.id }} confirm="Delete it?" className="plain small">Delete</Do></p>)}
    <h2>Schedule an event</h2><NewEvent topics={topics.map((t) => ({ id: t.id, name: t.name }))} />
    <h2>The next seven days of the daily</h2>{plan ? plan.map((p) => <section key={p.day} style={{ marginTop: 14 }}><b>{p.label}</b><ol className="plan">{p.ids.map((id, n) => <li key={id} className="between"><span>{qs.get(id)?.text} <b>{qs.get(id)?.answer}</b></span>{p.day > lagosDay() && <Do act={{ do: "swap-daily", day: p.day, n }} className="plain small">Swap</Do>}</li>)}</ol></section>) : <p>Approve at least a few questions of each difficulty and the daily plans itself.</p>}</>;
}
