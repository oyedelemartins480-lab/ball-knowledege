import { pool } from "@/lib/db";
import { isAdmin } from "@/lib/http";
import { dateTime } from "@/lib/time";
export default async function Page() {
  if (!(await isAdmin())) return null;
  const rows = (await pool.query("select * from app.staff_log order by id desc limit 200")).rows;
  return <><h1>Everything staff did</h1><div className="scroll"><table><thead><tr><th>When</th><th>What</th><th>Details</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{dateTime(r.created_at)}</td><td>{r.action}</td><td>{[r.target, r.note].filter(Boolean).join(" ")}</td></tr>)}</tbody></table></div></>;
}
