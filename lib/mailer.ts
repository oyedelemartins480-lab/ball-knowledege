import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { site } from "./config";
export type Outgoing = { id: string; to: string; template: string; subject: string; html: string; text: string; headers: Record<string, string> };
export class Permanent extends Error {}
export class DailyLimit extends Error {}

/** "Ball Knowledge <ballknowledge@wmars.live>" */
function sender() {
  const raw = process.env.EMAIL_FROM || `${site.name} <${site.contactEmail}>`;
  const m = raw.match(/^"?(.*?)"?\s*<(.+)>$/);
  return m ? { name: m[1], email: m[2] } : { name: site.name, email: raw };
}
// Brevo wants a UUID. The same email always gets the same one, so a quick retry can't send it twice.
function uuidFor(id: string) {
  const h = createHash("sha256").update(`${process.env.APP_SECRET}:${id}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
export async function deliverMail(m: Outgoing) {
  if (!process.env.BREVO_API_KEY) {
    if (process.env.VERCEL_ENV === "production") throw new Error("BREVO_API_KEY is not set");
    await mkdir(".emails", { recursive: true }); // on your own computer, emails land here instead
    await writeFile(`.emails/${m.id.padStart(5, "0")}-${m.template}.json`, JSON.stringify(m, null, 2));
    return;
  }
  const from = sender();
  const res = await fetch(process.env.BREVO_URL ?? "https://api.brevo.com/v3/smtp/email", {
    method: "POST", signal: AbortSignal.timeout(10000),
    headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: from, to: [{ email: m.to }], replyTo: { email: process.env.CONTACT_EMAIL ?? from.email, name: site.name },
      subject: m.subject, htmlContent: m.html, textContent: m.text, tags: [m.template],
      headers: { ...m.headers, idempotencyKey: uuidFor(m.id) },
    }),
  });
  if (res.ok) return;
  const body = (await res.text()).slice(0, 300);
  if (res.status === 402) throw new DailyLimit(body); // out of free emails for today
  if (res.status === 400) throw new Permanent(body);
  throw new Error(`${res.status} ${body}`);
}
