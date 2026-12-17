import { pool } from "@/lib/db";
import { isAdmin, json } from "@/lib/http";
// A cell starting with = + - or @ runs as a formula in Excel, so those get a leading quote.
const cell = (v: unknown) => { const s = v instanceof Date ? v.toISOString() : String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`; };
export async function GET() {
  if (!(await isAdmin())) return json({ error: "Sign in first." }, 401);
  const r = await pool.query(`select w.username, w.email, w.club_id, w.other_club, w.source, r.username as invited_by, w.confirmed_at, w.beta_requested
    from app.waitlist w left join app.waitlist r on r.id = w.referred_by order by w.created_at`);
  const cols = r.fields.map((f) => f.name);
  return new Response([cols.join(","), ...r.rows.map((x) => cols.map((k) => cell(x[k])).join(","))].join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=waitlist.csv", "Cache-Control": "no-store" } });
}
