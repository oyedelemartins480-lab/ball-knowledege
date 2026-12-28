import { Do } from "@/components/Staff";
import { pool } from "@/lib/db";
import { isAdmin } from "@/lib/http";
import { dateTime } from "@/lib/time";
export default async function Page() {
  if (!(await isAdmin())) return null;
  const rows = (await pool.query("select m.*, p.name from app.messages m left join app.players p on p.id = m.player_id where done_at is null order by m.id desc limit 60")).rows;
  return <><h1>Messages</h1>{rows.length === 0 && <p style={{ marginTop: 12 }}>Nothing waiting.</p>}<ul className="rows">{rows.map((m) => <li key={m.id} className="slot"><p><b>{{ feedback: "Feedback", ambassador: "Ambassador", creator: "Creator" }[m.kind as "feedback"]}</b>{m.name && ` from ${m.name}`}{m.contact && `, ${m.contact}`} <span className="muted">{dateTime(m.created_at)}</span></p><p style={{ whiteSpace: "pre-wrap", margin: "6px 0" }}>{m.body}</p><p className="muted small">{m.device}</p><Do act={{ do: "message-done", id: String(m.id) }} className="plain small">Done</Do></li>)}</ul></>;
}
