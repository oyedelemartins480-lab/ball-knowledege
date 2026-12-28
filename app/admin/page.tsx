import Link from "next/link";
import { Do, Fields } from "@/components/Staff";
import { clubById } from "@/lib/clubs";
import { pool } from "@/lib/db";
import { settings } from "@/lib/settings";
import { metrics } from "@/lib/staff";
import { isAdmin } from "@/lib/http";
export default async function Admin() {
  if (!(await isAdmin())) return null;
  const q = async (sql: string) => (await pool.query(sql)).rows;
  const [s, m, [t], sources, clubs, [mail], [bank], events] = await Promise.all([settings(), metrics(),
    q("select count(*)::int total, count(confirmed_at)::int confirmed, count(*) filter (where beta_requested and not beta_invited)::int beta, count(*) filter (where referred_by is not null and confirmed_at is not null)::int invited from app.accounts"),
    q("select coalesce(source, 'direct') source, count(*)::int n, count(confirmed_at)::int confirmed from app.accounts group by 1 order by 2 desc limit 10"),
    q("select club_id, count(*)::int n from app.accounts where confirmed_at is not null group by 1 order by 2 desc"),
    q("select count(*) filter (where sent_at is null and failed_at is null)::int waiting, count(*) filter (where sent_at > now() - interval '1 day')::int sent, count(failed_at)::int failed from app.outbox"),
    q("select count(*) filter (where status='live' and purpose='game')::int live, count(*) filter (where status='live' and purpose='signup')::int quiz, count(*) filter (where status='draft')::int draft, count(*) filter (where status='pulled' and exists (select 1 from app.question_reports r where r.question_id = q.id and r.resolved_at is null))::int pulled from app.questions q"),
    q("select slug, name from app.events where slots[array_upper(slots,1)] > now() order by slots[1]")]);
  const goals: [string, string | number, string][] = [["Come back the next day", `${m.day1 ?? 0}%`, "35%"], ["Come back a week later", `${m.day7 ?? 0}%`, "15%"], ["Games per player per day", m.games_each ?? 0, "3"], ["Games that get shared", `${m.shared ?? 0}%`, "10%"], ["Reports per 1,000 questions", m.reports ?? 0, "under 5"]];
  return <><h1>{s.open ? "Open to everyone" : "Not open yet"}</h1>
    <p style={{ margin: "10px 0 14px" }}>{s.open ? "Anyone can play." : "Only you, and testers you invite, can play. Everyone else sees the waitlist."} {s.paused && <b>Games are paused.</b>}</p>
    <div className="actions" style={{ maxWidth: 620 }}><Do act={{ do: "switch", key: "open", on: !s.open }} confirm={s.open ? "Close the game to the public?" : `Let everyone in? ${bank.live} questions are live.`} className="btn">{s.open ? "Close the game" : "Open the game"}</Do><Do act={{ do: "switch", key: "paused", on: !s.paused }} confirm={s.paused ? undefined : "Stop all games now?"}>{s.paused ? "Start games again" : "Pause all games"}</Do></div>
    <h2>Players</h2><p><b>{m.today}</b> played today, <b>{m.week}</b> this week. {m.accounts} named players and {m.guests} guests.</p>
    <div className="scroll"><table style={{ maxWidth: 620 }}><thead><tr><th>Last 7 days</th><th className="num">Now</th><th className="num">Goal</th></tr></thead><tbody>{goals.map(([a, b, c]) => <tr key={a}><td>{a}</td><td className="num"><b>{b}</b></td><td className="num">{c}</td></tr>)}</tbody></table></div>
    <h2>Question bank</h2><p>{bank.live} live for games, {bank.quiz} for the front page quiz, {bank.draft} to check, {bank.pulled} taken down by reports. <Link href="/admin/questions">Check questions</Link></p>
    <h2>Sign-ups</h2><p><b>{t.confirmed}</b> confirmed of {t.total} ({t.total ? Math.round((t.confirmed / t.total) * 100) : 0}%). {t.invited} came from a friend&apos;s link. <a href="/api/admin/export">Download the list</a></p>
    <div className="two start" style={{ marginTop: 4 }}><section><table><thead><tr><th>Source</th><th className="num">Sign-ups</th><th className="num">Confirmed</th></tr></thead><tbody>{sources.map((r) => <tr key={r.source}><td>{r.source}</td><td className="num">{r.n}</td><td className="num">{r.confirmed}</td></tr>)}</tbody></table></section><section><table><thead><tr><th>Club</th><th className="num">Fans</th></tr></thead><tbody>{clubs.map((r) => <tr key={r.club_id}><td>{clubById(r.club_id).name}</td><td className="num">{r.n}</td></tr>)}</tbody></table></section></div>
    <h2>Emails</h2><p>{mail.sent} sent in the last 24 hours, {mail.waiting} waiting, {mail.failed} failed.</p>
    <p style={{ marginTop: 14 }}>{t.beta} people are waiting for a test seat. An invite also lets them in before you open.</p><Fields act={{ do: "campaign", name: "beta-invite" }} fields={[{ name: "limit", label: "How many", number: true, value: "50" }]} button="Invite testers" confirm="Send the invites?" />
    <p style={{ marginTop: 14 }}><Do act={{ do: "campaign", name: "we-are-open", limit: 100000 }} confirm="Email everyone who asked?">Tell the list we&apos;re open</Do></p>
    {events.map((e) => <p key={e.slug} style={{ marginTop: 14 }}><Do act={{ do: "campaign", name: "cup-reminder", limit: 100000, event: e.slug }} confirm="Email everyone who asked?">Send the {e.name} reminder</Do></p>)}</>;
}
