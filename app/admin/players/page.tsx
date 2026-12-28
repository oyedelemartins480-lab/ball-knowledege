import Link from "next/link";
import { Do, Fields } from "@/components/Staff";
import { clubById } from "@/lib/clubs";
import { pool } from "@/lib/db";
import { isAdmin } from "@/lib/http";
import { dateTime } from "@/lib/time";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; name?: string }> }) {
  if (!(await isAdmin())) return null;
  const { q = "", name } = await searchParams;
  if (name) {
    const p = (await pool.query("select * from app.players where lower(name) = lower($1) and not guest", [name])).rows[0]; if (!p) return <p>We can&apos;t find that player.</p>;
    const [reports, speed] = await Promise.all([pool.query("select reason, created_at from app.player_reports where player_id = $1 and resolved_at is null order by id desc", [p.id]), pool.query("select count(*)::int n, round(100.0 * count(*) filter (where correct) / nullif(count(*),0))::int accuracy, round(avg(ms))::int average, round(stddev(ms))::int spread, count(*) filter (where correct and ms < 900)::int instant from app.answers where player_id = $1 and pick is not null", [p.id])]), s = speed.rows[0];
    return <><h1>{p.name}</h1><p style={{ marginTop: 10 }}>{clubById(p.club_id).name}. {p.xp.toLocaleString("en-NG")} XP, rating {p.rating}. Joined {dateTime(p.created_at)}. {p.suspended_until > new Date() && <b>Suspended until {dateTime(p.suspended_until)}.</b>}</p>
      <h2>Does the play look human?</h2><p>{s.n} answers, {s.accuracy ?? 0}% right. Average {((s.average ?? 0) / 1000).toFixed(1)}s, spread {((s.spread ?? 0) / 1000).toFixed(1)}s. {s.instant} right answers came in under 0.9 seconds.</p><p className="muted">People need about a second to read. Many instant right answers, or almost no spread, is worth a closer look. On its own it proves nothing.</p>
      <h2>Reports</h2>{reports.rows.length ? <>{reports.rows.map((r, i) => <p key={i}>{r.reason} <span className="muted">{dateTime(r.created_at)}</span></p>)}<Do act={{ do: "clear-reports", name: p.name }}>Nothing wrong here</Do></> : <p>None open.</p>}
      <h2>Rename</h2><Fields act={{ do: "rename", name: p.name }} fields={[{ name: "to", label: "New name" }]} button="Rename" confirm="Change their name?" />
      <h2>Suspend</h2><Fields act={{ do: "suspend", name: p.name }} fields={[{ name: "days", label: "Days (0 lifts it)", number: true, value: "7" }, { name: "why", label: "What they will read" }]} button="Suspend" confirm="Are you sure?" /></>;
  }
  const [rows, reported] = await Promise.all([pool.query("select name, club_id, xp, seen_at from app.players where not guest and name ilike $1 || '%' order by seen_at desc limit 50", [q.slice(0, 20).replace(/[%_\\]/g, "")]), pool.query("select p.name, count(*)::int n, array_agg(distinct r.reason) reasons from app.player_reports r join app.players p on p.id = r.player_id where r.resolved_at is null group by 1 order by 2 desc limit 30")]);
  return <><h1>Players</h1>{reported.rows.length > 0 && <><h2>Reported</h2><ul className="rows">{reported.rows.map((r) => <li key={r.name}><Link className="rowlink" href={`/admin/players?name=${r.name}`}><b>{r.name}</b><span>{r.n}: {r.reasons.slice(0, 3).join("; ")}</span></Link></li>)}</ul></>}
    <form className="inline" style={{ margin: "14px 0" }}><label>Name starts with<input className="input" name="q" defaultValue={q} /></label><button className="btn line small-btn">Search</button></form><ul className="rows">{rows.rows.map((r) => <li key={r.name}><Link className="rowlink" href={`/admin/players?name=${r.name}`}><b>{r.name}</b><span>{clubById(r.club_id).name}, {r.xp.toLocaleString("en-NG")} XP, last seen {dateTime(r.seen_at)}</span></Link></li>)}</ul></>;
}
