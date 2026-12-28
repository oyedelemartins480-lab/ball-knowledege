import { after } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { Refused } from "@/lib/game";
import { fromOurSite, isAdmin, json } from "@/lib/http";
import { flushOutbox } from "@/lib/outbox";
import { campaign, log, renamePlayer, suspend, swapDaily, voidGame } from "@/lib/staff";
import { isTopic } from "@/lib/topics";
const text = (max: number) => z.string().trim().max(max), who = text(40).min(2);
const shape = z.discriminatedUnion("do", [
  z.object({ do: z.literal("switch"), key: z.enum(["open", "paused"]), on: z.boolean() }),
  z.object({ do: z.literal("campaign"), name: text(20), limit: z.number().int().min(1).max(100000), event: text(40).optional() }),
  z.object({ do: z.literal("event"), name: text(60).min(3), blurb: text(400), topic: z.string().refine(isTopic), times: z.array(z.iso.datetime()).min(1).max(12) }),
  z.object({ do: z.literal("event-delete"), id: z.uuid() }),
  z.object({ do: z.literal("void"), code: text(8), reason: text(200).min(3) }),
  z.object({ do: z.literal("suspend"), name: text(20), days: z.number().int().min(0).max(3650), why: text(300) }),
  z.object({ do: z.literal("rename"), name: text(20), to: text(12) }),
  z.object({ do: z.literal("clear-reports"), name: text(20) }),
  z.object({ do: z.literal("message-done"), id: z.string().regex(/^\d+$/) }),
  z.object({ do: z.literal("swap-daily"), day: z.iso.date(), n: z.number().int().min(0).max(4) }),
  z.object({ do: z.literal("approve-batch"), batch: text(80).min(1), reviewer: who, ids: z.array(z.uuid()).min(1).max(200) }),
  z.object({ do: z.literal("question-status"), id: z.uuid(), to: z.enum(["draft", "pulled", "live"]), reviewer: who }),
]);
export async function POST(req: Request) {
  if (!fromOurSite(req) || !(await isAdmin())) return json({ error: "Sign in again." }, 401);
  const p = shape.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Check what you typed and try again." }, 400);
  const a = p.data;
  try {
    let note = "";
    switch (a.do) {
      case "switch": await pool.query("update app.settings set value = $2 where key = $1", [a.key, a.on ? "yes" : "no"]); note = `${a.key} ${a.on ? "on" : "off"}`; break;
      case "campaign": { const n = await campaign(a.name, a.limit, a.event); await log("campaign", a.name, `${n} queued`); after(() => flushOutbox(20)); return json({ ok: true, said: `${n} queued. They go out at up to ${process.env.EMAIL_DAILY_LIMIT ?? 300} a day.` }); }
      case "event": {
        const slug = a.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 34) || "event";
        const taken = (await pool.query("select 1 from app.events where slug = $1", [slug])).rowCount;
        await pool.query("insert into app.events (slug, name, blurb, topic, slots) values ($1,$2,$3,$4,(select array_agg(t order by t) from unnest($5::timestamptz[]) t))", [taken ? `${slug}-${Date.now() % 1e4}` : slug, a.name, a.blurb, a.topic, a.times]); note = a.name; break;
      }
      case "event-delete": await pool.query("delete from app.events where id = $1", [a.id]); break;
      case "void": await voidGame(a.code, a.reason); note = `${a.code}: ${a.reason}`; break;
      case "suspend": await suspend(a.name, a.days, a.why); note = `${a.name}, ${a.days} days: ${a.why}`; break;
      case "rename": await renamePlayer(a.name, a.to); note = `${a.name} to ${a.to}`; break;
      case "clear-reports": await pool.query("update app.player_reports r set resolved_at = now() from app.players p where p.id = r.player_id and lower(p.name) = lower($1) and r.resolved_at is null", [a.name]); note = a.name; break;
      case "message-done": await pool.query("update app.messages set done_at = now() where id = $1", [a.id]); break;
      case "swap-daily": await swapDaily(a.day, a.n); note = a.day; break;
      // Only the questions that were on the reviewer's screen, so nothing is approved unseen.
      case "approve-batch": { const r = await pool.query("update app.questions set status = 'live', reviewed_by = $2, reviewed_at = now() where batch = $1 and status = 'draft' and id = any($3::uuid[])", [a.batch, a.reviewer, a.ids]); note = `${a.batch}: ${r.rowCount} by ${a.reviewer}`; break; }
      case "question-status": await pool.query("update app.questions set status = $2, reviewed_by = $3, reviewed_at = now() where id = $1", [a.id, a.to, a.reviewer]); if (a.to === "live") await pool.query("update app.question_reports set resolved_at = now() where question_id = $1 and resolved_at is null", [a.id]); note = `${a.id} to ${a.to} by ${a.reviewer}`; break;
    }
    await log(a.do, "", note);
    return json({ ok: true });
  } catch (e) {
    if (e instanceof Refused) return json({ error: e.message }, e.code);
    console.error("admin failed", a.do, e);
    return json({ error: "That didn't save. Try again." }, 500);
  }
}
