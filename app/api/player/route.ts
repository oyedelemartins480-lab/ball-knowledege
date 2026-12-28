import { z } from "zod";
import { clubs } from "@/lib/clubs";
import { pool, tx } from "@/lib/db";
import { fromOurSite, json, tooMany } from "@/lib/http";
import { Refused } from "@/lib/game";
import { getPlayer, playerByName } from "@/lib/players";
import { usernameAllowed, usernamePattern } from "@/lib/rules";
import { createSquad, joinSquad, leaveSquad } from "@/lib/squads";
import { isPushService } from "@/lib/push";
import { isTopic } from "@/lib/topics";

const name = z.string().max(20), text = (max: number) => z.string().trim().max(max);
const shape = z.discriminatedUnion("do", [
  z.object({ do: z.literal("welcome"), under18: z.boolean(), school: z.string().max(20).nullable(), hall: text(40).nullable() }),
  z.object({ do: z.literal("profile"), club: z.string().refine((id) => clubs.some((c) => c.id === id)), school: z.string().max(20).nullable(), hall: text(40).nullable(), showName: z.boolean() }),
  z.object({ do: z.literal("rename"), name: z.string().trim().regex(usernamePattern) }),
  z.object({ do: z.literal("pin"), subject: z.string().refine(isTopic).nullable() }),
  z.object({ do: z.enum(["follow", "unfollow", "block", "unblock"]), name }),
  z.object({ do: z.literal("report-player"), name, reason: text(300).min(3) }),
  z.object({ do: z.literal("report-question"), question: z.uuid(), reason: text(300).min(3) }),
  z.object({ do: z.literal("reminders"), on: z.boolean(), hour: z.number().int().min(7).max(22) }),
  z.object({ do: z.literal("subscribe"), endpoint: z.url().max(600).refine(isPushService), p256dh: z.string().max(200), auth: z.string().max(100) }),
  z.object({ do: z.literal("shared"), kind: text(20) }), z.object({ do: z.literal("read-notices") }),
  z.object({ do: z.literal("message"), kind: z.enum(["feedback", "ambassador", "creator"]), body: text(1000).min(5), contact: text(120).optional() }),
  z.object({ do: z.literal("squad-create"), name }), z.object({ do: z.literal("squad-join"), code: z.string().max(8) }), z.object({ do: z.literal("squad-leave") }), z.object({ do: z.literal("squad-remove"), name }),
]);
export async function POST(req: Request) {
  if (!fromOurSite(req)) return json({ error: "Reload the page and try again." }, 403);
  const parsed = shape.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Check what you typed and try again." }, 400);
  const a = parsed.data, me = await getPlayer();
  if (a.do === "message") { // works signed out too
    if (await tooMany(`message:${me?.id ?? "guest"}`, me ? 5 : 40, 60)) return json({ error: "We've got your messages. Give us an hour." }, 429);
    await pool.query("insert into app.messages (player_id, kind, body, contact, device) values ($1,$2,$3,$4,$5)", [me?.id ?? null, a.kind, a.body, a.contact || null, req.headers.get("user-agent")?.slice(0, 300) ?? null]);
    return json({ ok: true });
  }
  if (!me) return json({ error: "signed-out" }, 401);
  const them = async (n: string) => { const p = await playerByName(n); if (!p || p.id === me.id) throw new Refused("We can't find that player.", 404); return p; };
  try {
    switch (a.do) {
      case "welcome": await pool.query("update app.players set under_18 = $2, show_name = $3, school_id = (select id from app.schools where id = $4), hall = nullif($5,'') where id = $1", [me.id, a.under18, !a.under18, a.school, a.hall]); break;
      case "profile": await tx(async (db) => {
        await db.query("update app.players set club_id = $2, school_id = (select id from app.schools where id = $3), hall = nullif($4,''), show_name = $5 where id = $1", [me.id, a.club, a.school, a.hall, a.showName]);
        await db.query("update app.accounts set club_id = $2 where id = $1", [me.id, a.club]);
      }); break;
      case "rename": {
        if (me.guest) throw new Refused("Claim your name first.", 403);
        if (!usernameAllowed(a.name)) throw new Refused("Someone already wears that name. Try another.");
        if (a.name.toLowerCase() !== me.name.toLowerCase() && (await tooMany(`rename:${me.id}`, 2, 43200))) throw new Refused("You can change your name twice a month.", 429);
        try {
          await tx(async (db) => {
            await db.query("delete from app.accounts where confirmed_at is null and hold_expires_at <= now() and lower(username) = lower($1)", [a.name]);
            await db.query("update app.accounts set username = $2 where id = $1", [me.id, a.name]);
            await db.query("update app.players set name = $2 where id = $1", [me.id, a.name]);
          });
        } catch (e) { if ((e as { code?: string }).code === "23505") throw new Refused("Someone already wears that name. Try another."); throw e; }
        break;
      }
      case "pin": {
        const r = await pool.query("update app.players p set pinned_degree = case when $2::text is null then null else (select d.level || ':' || d.subject from app.degree_progress d where d.player_id = p.id and d.subject = $2 and d.level > 0) end where id = $1", [me.id, a.subject]);
        if (!r.rowCount) throw new Refused("That didn't save."); break;
      }
      case "follow": {
        const p = await them(a.name);
        if (Number((await pool.query("select count(*) from app.follows where player_id = $1", [me.id])).rows[0].count) >= 100) throw new Refused("You can follow 100 rivals at most.");
        if ((await pool.query("select 1 from app.blocks where (player_id = $1 and blocked_id = $2) or (player_id = $2 and blocked_id = $1)", [me.id, p.id])).rowCount) throw new Refused("You can't follow this player.");
        await pool.query("insert into app.follows (player_id, rival_id) values ($1,$2) on conflict do nothing", [me.id, p.id]); break;
      }
      case "unfollow": await pool.query("delete from app.follows where player_id = $1 and rival_id = $2", [me.id, (await them(a.name)).id]); break;
      case "block": { const p = await them(a.name); await pool.query("insert into app.blocks (player_id, blocked_id) values ($1,$2) on conflict do nothing", [me.id, p.id]); await pool.query("delete from app.follows where (player_id = $1 and rival_id = $2) or (player_id = $2 and rival_id = $1)", [me.id, p.id]); break; }
      case "unblock": await pool.query("delete from app.blocks where player_id = $1 and blocked_id = $2", [me.id, (await them(a.name)).id]); break;
      case "report-player": await pool.query("insert into app.player_reports (player_id, reporter_id, reason) values ($1,$2,$3) on conflict (player_id, reporter_id) do update set reason = excluded.reason, resolved_at = null", [(await them(a.name)).id, me.id, a.reason]); break;
      case "report-question": {
        // Only someone who was shown the question can report it, so nobody can pull the bank down from outside.
        if (!(await pool.query("select 1 from app.answers where player_id = $1 and question_id = $2 limit 1", [me.id, a.question])).rowCount) throw new Refused("You can only report a question you've played.", 403);
        await pool.query("insert into app.question_reports (question_id, reporter, reason) values ($1,$2,$3) on conflict do nothing", [a.question, me.id, a.reason]); break;
      }
      case "reminders": await pool.query("update app.players set reminders = $2, reminder_hour = $3 where id = $1", [me.id, a.on, a.hour]); break;
      case "subscribe": await pool.query("insert into app.push_subscriptions (endpoint, player_id, p256dh, auth) values ($1,$2,$3,$4) on conflict (endpoint) do update set player_id = $2, p256dh = $3, auth = $4", [a.endpoint, me.id, a.p256dh, a.auth]); break;
      case "shared": if (!(await tooMany(`share:${me.id}`, 40, 60))) await pool.query("insert into app.shares (player_id, kind) values ($1,$2)", [me.id, a.kind]); break;
      case "read-notices": await pool.query("update app.notices set read_at = now() where player_id = $1 and read_at is null", [me.id]); break;
      case "squad-create": return json({ code: (await createSquad(me, a.name.trim())).code });
      case "squad-join": await joinSquad(me, a.code); break;
      case "squad-leave": await leaveSquad(me); break;
      case "squad-remove": await leaveSquad(me, a.name); break;
    }
    return json({ ok: true });
  } catch (e) {
    if (e instanceof Refused) return json({ error: e.message }, e.code);
    console.error("player action failed", a.do, e);
    return json({ error: "Something broke on our side. Tap again." }, 500);
  }
}
