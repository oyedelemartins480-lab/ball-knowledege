import type pg from "pg";
import { pool } from "./db";
import { render, type Template } from "../emails/templates";
import { site } from "./config";
import { deliverMail, DailyLimit, Permanent } from "./mailer";
import { signToken } from "./tokens";

type Person = { id: string | null; email: string; username: string; club_id: string };
export async function queue(db: pg.PoolClient, to: Person, template: Template, o: { priority?: number; dedupe?: string; payload?: Record<string, string> } = {}) {
  await db.query(
    "insert into app.outbox (entry_id, to_email, template, payload, dedupe_key, priority) values ($1,$2,$3,$4,$5,$6) on conflict (dedupe_key) do nothing",
    [to.id, to.email, template, { username: to.username, club: to.club_id, ...o.payload }, o.dedupe ?? null, o.priority ?? 5]);
}

type Row = { id: string; entry_id: string | null; to_email: string; template: Template; payload: Record<string, string>; attempts: number };

/** Sends what is waiting. Safe to run from several places at once. */
export async function flushOutbox(max = 20) {
  const limit = Number(process.env.EMAIL_DAILY_LIMIT ?? 300);
  let sent = 0;
  for (let i = 0; i < max; i++) {
    const today = Number((await pool.query("select count(*) from app.outbox where sent_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'")).rows[0].count);
    if (today >= limit) return { sent, stopped: "daily limit reached" };
    // Claim one email by pushing its next attempt forward. "skip locked" means two workers never pick the same one.
    const row = (await pool.query<Row>(
      `update app.outbox set attempts = attempts + 1, next_attempt_at = now() + make_interval(mins => 2 * (4 ^ least(attempts, 5))::int)
       where id = (select id from app.outbox where sent_at is null and failed_at is null and next_attempt_at <= now()
                   order by priority, id for update skip locked limit 1) returning *`)).rows[0];
    if (!row) break;
    try {
      await deliver(row);
      // The address is no longer needed here once the email has gone.
      await pool.query("update app.outbox set sent_at = now(), to_email = null, payload = '{}' where id = $1", [row.id]);
      sent++;
    } catch (e) {
      const msg = String((e as Error).message).slice(0, 300);
      if (e instanceof DailyLimit) {
        await pool.query("update app.outbox set attempts = attempts - 1, next_attempt_at = now() + interval '1 hour', last_error = $2 where id = $1", [row.id, msg]);
        return { sent, stopped: "provider daily limit reached" };
      }
      const dead = e instanceof Permanent || row.attempts >= 6;
      await pool.query("update app.outbox set last_error = $2, failed_at = case when $3 then now() end where id = $1", [row.id, msg, dead]);
      console.error("email failed", { id: row.id, template: row.template, dead, msg });
    }
  }
  return { sent };
}

async function deliver(row: Row) {
  const link = (kind: "confirm" | "login" | "email", path: string) => (row.entry_id ? `${site.url}/${path}?t=${signToken(kind, row.entry_id)}` : "");
  const manageUrl = link("email", "email");
  const mail = render(row.template, { ...row.payload, username: row.payload.username, club: row.payload.club, confirmUrl: link("confirm", "confirm"), loginUrl: link("login", "open"), manageUrl });
  const headers: Record<string, string> = manageUrl && mail.canUnsubscribe
    ? { "List-Unsubscribe": `<${manageUrl.replace("/email?", "/api/unsubscribe?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {};
  await deliverMail({ id: row.id, to: row.to_email, template: row.template, subject: mail.subject, html: mail.html, text: mail.text, headers });
}
