import { after } from "next/server";
import { z } from "zod";
import { fromOurSite, json, tooMany, visitor } from "@/lib/http";
import * as game from "@/lib/game";
import { ensurePlayer, getPlayer, suspended } from "@/lib/players";
import { canPlay, settings } from "@/lib/settings";
import { tick } from "@/lib/tick";
import { isTopic } from "@/lib/topics";

const topic = z.string().refine(isTopic), code = z.string().trim().min(4).max(8), n = z.number().int().min(0).max(9), pick = z.number().int().min(0).max(3);
const shape = z.discriminatedUnion("do", [
  z.object({ do: z.literal("daily") }), z.object({ do: z.literal("quick") }), z.object({ do: z.literal("solo"), topic }),
  z.object({ do: z.literal("create"), topic, max: z.number().int().min(2).max(100) }), z.object({ do: z.literal("join"), code }), z.object({ do: z.literal("showdown"), at: z.iso.datetime() }),
  z.object({ do: z.literal("challenge-from"), code }), z.object({ do: z.literal("challenge"), code }),
  z.object({ do: z.literal("next"), code }), z.object({ do: z.literal("answer"), code, n, pick: pick.nullable() }),
  z.object({ do: z.literal("room-answer"), code, n, pick }), z.object({ do: z.literal("start"), code }), z.object({ do: z.literal("leave"), code }), z.object({ do: z.literal("remove"), code, name: z.string().max(20) }),
]);
const starts = new Set(["daily", "quick", "solo", "create", "join", "showdown", "challenge-from", "challenge"]);

export async function POST(req: Request) {
  if (!fromOurSite(req)) return json({ error: "Reload the page and try again." }, 403);
  const p = shape.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Something in that request was off. Reload and try again." }, 400);
  const a = p.data;
  try {
    if (!(await canPlay())) return json({ error: (await settings()).paused ? "Games are paused for a few minutes. Your streak is safe." : "We haven't opened yet." }, 503);
    // Playing never needs a sign-up, but only starting a game can create a guest.
    const me = starts.has(a.do) ? await (async () => {
      const known = await getPlayer();
      if (!known && (await tooMany(`guest:${visitor(req)}`, 200, 60))) throw new game.Refused("Too many new players from this network. Try again in an hour.", 429);
      return known ?? ensurePlayer();
    })() : await getPlayer();
    if (!me) return json({ error: "signed-out" }, 401);
    if (suspended(me)) return json({ error: "suspended" }, 403);
    if (starts.has(a.do) && (await tooMany(`start:${me.id}`, 60, 60))) return json({ error: "That's a lot of games. Take a short break." }, 429);
    if (starts.has(a.do)) after(tick);
    switch (a.do) {
      case "daily": return json({ code: await game.startDaily(me) });
      case "solo": return json({ code: await game.startSolo(me, a.topic) });
      case "quick": return json({ code: await game.quickPlay(me) });
      case "create": return json({ code: (await game.createRoom(me, a.topic, a.max)).code });
      case "join": return json({ code: (await game.joinRoom(me, a.code)).code });
      case "showdown": return json({ code: await game.joinShowdown(me, new Date(a.at)) });
      case "challenge-from": return json({ code: await game.challengeFrom(me, a.code) });
      case "challenge": return json({ code: await game.joinChallenge(me, a.code) });
      case "next": return json(await game.soloNext(me, a.code));
      case "answer": return json(await game.soloAnswer(me, a.code, a.n, a.pick));
      case "room-answer": return json(await game.answerRoom(me, a.code, a.n, a.pick));
      case "start": await game.startRoom(me, a.code); return json({ ok: true });
      case "leave": await game.leaveRoom(me, a.code); return json({ ok: true });
      case "remove": await game.removePlayer(me, a.code, a.name); return json({ ok: true });
    }
  } catch (e) {
    if (e instanceof game.Refused) return json({ error: e.message }, e.code);
    console.error("play failed", a.do, e);
    return json({ error: "Something broke on our side. Tap again." }, 500);
  }
}
