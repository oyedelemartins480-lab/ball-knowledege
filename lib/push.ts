import { createECDH, createHmac } from "node:crypto";
import webpush from "web-push";
import { site } from "./config";
import { pool } from "./db";
import { addDays, lagosDay, lagosHour } from "./time";
// Push needs a key pair. We derive it from APP_SECRET, so there is nothing extra to set up.
let keys: { publicKey: string; privateKey: string } | undefined;
export function pushKeys() {
  if (!keys) {
    const secret = process.env.APP_SECRET;
    if (!secret) throw new Error("APP_SECRET is not set");
    const ec = createECDH("prime256v1");
    ec.setPrivateKey(createHmac("sha256", secret).update("web push key").digest());
    keys = { publicKey: ec.getPublicKey().toString("base64url"), privateKey: ec.getPrivateKey().toString("base64url").padStart(43, "A") };
  }
  return keys;
}
/** We only ever send to the browser makers' own push services, never to an address somebody typed in. */
export function isPushService(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && ["fcm.googleapis.com", "updates.push.services.mozilla.com", ".push.apple.com", ".notify.windows.com"].some((h) => (h.startsWith(".") ? u.hostname.endsWith(h) : u.hostname === h));
  } catch { return false; }
}
/** One reminder a day at most, never late at night, and never to someone who has already played today. */
export async function sendReminders() {
  const hour = lagosHour(), today = lagosDay();
  if (hour < 7 || hour > 22) return 0;
  const due = (await pool.query(
    `update app.push_subscriptions s set last_sent = $1::date from app.players p
     where p.id = s.player_id and p.reminders and p.reminder_hour <= $2 and (s.last_sent is null or s.last_sent < $1::date) and (p.last_day is null or p.last_day < $1::date)
       and s.endpoint in (select endpoint from app.push_subscriptions where last_sent is null or last_sent < $1::date limit 200)
     returning s.endpoint, s.p256dh, s.auth, p.streak, p.last_day::text last_day`, [today, hour])).rows;
  const { publicKey, privateKey } = pushKeys();
  await Promise.all(due.map(async (d) => {
    const alive = d.streak > 1 && d.last_day === addDays(today, -1);
    const body = JSON.stringify({ title: alive ? `Your ${d.streak}-day streak ends tonight` : "Today's five questions are up", body: alive ? "Five questions. One minute. Keep it alive." : "Same five for everyone. One try.", url: "/daily" });
    try {
      await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, body, { vapidDetails: { subject: site.url.startsWith("https") ? site.url : `mailto:${site.contactEmail}`, publicKey, privateKey }, TTL: 4 * 3600, timeout: 8000 });
    } catch (e) {
      if ([404, 410].includes((e as { statusCode?: number }).statusCode ?? 0)) await pool.query("delete from app.push_subscriptions where endpoint = $1", [d.endpoint]);
      else console.error("push failed", (e as Error).message);
    }
  }));
  return due.length;
}
