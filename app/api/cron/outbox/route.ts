import { pool } from "@/lib/db";
import { json } from "@/lib/http";
import { flushOutbox } from "@/lib/outbox";
import { same } from "@/lib/tokens";
export const maxDuration = 60;
// Sends anything still waiting and clears out old rows.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !same(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return json({ error: "no" }, 401);
  await pool.query("delete from app.rate_limits where window_start < now() - interval '2 days'");
  await pool.query("delete from app.waitlist where confirmed_at is null and hold_expires_at < now() - interval '7 days'");
  return json(await flushOutbox(100));
}
