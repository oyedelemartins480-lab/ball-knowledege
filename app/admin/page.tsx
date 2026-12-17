import { Logo } from "@/components/Bits";
import { clubById } from "@/lib/clubs";
import { pool } from "@/lib/db";
import { isAdmin } from "@/lib/http";
import { Login } from "./Login";
export const metadata = { title: "Admin", robots: { index: false } };
export default async function Admin() {
  const head = <header className="pitch"><div className="wrap top"><Logo /></div></header>;
  if (!(await isAdmin())) return <>{head}<main className="narrow page"><h1>Admin</h1><Login /></main></>;
  const q = async (sql: string) => (await pool.query(sql)).rows;
  const [[t], clubs, sources, [mail], recent, [bank]] = await Promise.all([
    q("select count(*)::int total, count(confirmed_at)::int confirmed, count(*) filter (where beta_requested)::int beta, count(*) filter (where referred_by is not null and confirmed_at is not null)::int invited from app.waitlist"),
    q("select club_id, count(*)::int n from app.waitlist where confirmed_at is not null group by 1 order by 2 desc"),
    q("select coalesce(source, 'direct') source, count(*)::int n, count(confirmed_at)::int confirmed from app.waitlist group by 1 order by 2 desc limit 10"),
    q("select count(*) filter (where sent_at is null and failed_at is null)::int waiting, count(*) filter (where sent_at > now() - interval '1 day')::int sent, count(failed_at)::int failed from app.outbox"),
    q("select username, club_id, confirmed_at, created_at from app.waitlist order by created_at desc limit 20"),
    q("select count(*) filter (where status='draft')::int draft, count(*) filter (where status='live')::int live, count(*) filter (where status='pulled')::int pulled from app.questions"),
  ]);
  const pct = t.total ? Math.round((t.confirmed / t.total) * 100) : 0;
  const when = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return <>{head}<main className="wrap page prose"><h1>Waitlist</h1>
    <p style={{ margin: "10px 0 18px", fontSize: 20 }}><b>{t.confirmed}</b> confirmed of {t.total} sign-ups ({pct}%). <b>{t.invited}</b> came from a friend&apos;s link. <b>{t.beta}</b> want a test seat.</p>
    <a className="btn" href="/api/admin/export">Download the list (CSV)</a>
    <div className="two start" style={{ marginTop: 12 }}>
      <section><h2>Clubs</h2><table><tbody>{clubs.map((c) => <tr key={c.club_id}><td>{clubById(c.club_id).name}</td><td className="num">{c.n}</td></tr>)}</tbody></table></section>
      <section><h2>Where people came from</h2><table><thead><tr><th>Source</th><th className="num">Sign-ups</th><th className="num">Confirmed</th></tr></thead><tbody>{sources.map((s) => <tr key={s.source}><td>{s.source}</td><td className="num">{s.n}</td><td className="num">{s.confirmed}</td></tr>)}</tbody></table></section>
    </div>
    <h2>Emails</h2><p>{mail.sent} sent in the last 24 hours, {mail.waiting} waiting, {mail.failed} failed.</p>
    <h2>Question bank</h2><p>{bank.live} live, {bank.draft} to check, {bank.pulled} pulled. <a href="/admin/questions">Check questions</a></p>
    <h2>Latest sign-ups</h2><div className="scroll"><table><thead><tr><th>Name</th><th>Club</th><th>Signed up</th><th>Confirmed</th></tr></thead><tbody>{recent.map((r) => <tr key={r.username}><td>{r.username}</td><td>{clubById(r.club_id).name}</td><td>{when(r.created_at)}</td><td>{r.confirmed_at ? when(r.confirmed_at) : "Not yet"}</td></tr>)}</tbody></table></div>
  </main></>;
}
