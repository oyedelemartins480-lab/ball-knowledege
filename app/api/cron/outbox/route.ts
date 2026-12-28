import { json } from "@/lib/http";
import { sweepRooms } from "@/lib/game";
import { flushOutbox } from "@/lib/outbox";
import { sendReminders } from "@/lib/push";
import { weeklyBadges } from "@/lib/rewards";
import { nightly } from "@/lib/tick";
import { same } from "@/lib/tokens";
export const maxDuration = 60;
// Runs once a night: clears out old rows, pays last week's badges and sends anything still waiting.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !same(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return json({ error: "no" }, 401);
  const jobs = { sweepRooms, nightly, weeklyBadges, sendReminders }, failed: string[] = [];
  for (const [name, job] of Object.entries(jobs)) try { await job(); } catch (e) { failed.push(name); console.error("nightly job failed", name, e); } // one broken job never stops the rest
  return json({ ...(await flushOutbox(100)), failed });
}
