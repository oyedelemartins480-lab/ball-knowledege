import { after } from "next/server";
import { z } from "zod";
import { fromOurSite, json, tooMany, visitor } from "@/lib/http";
import { flushOutbox } from "@/lib/outbox";
import { emailKey, signupSchema } from "@/lib/rules";
import { fingerprint } from "@/lib/tokens";
import { getPlayer } from "@/lib/players";
import { signUp } from "@/lib/waitlist";

export async function POST(req: Request) {
  if (!fromOurSite(req)) return json({ error: "Open the sign-up page and try again." }, 403);
  const parsed = signupSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const f = z.flattenError(parsed.error).fieldErrors;
    return json({ fields: { username: f.username?.[0], email: f.email?.[0], club: f.club?.[0] } }, 400);
  }
  const s = parsed.data;
  if (s.website) return json({ ok: true }); // a bot: let it think it worked
  if (await tooMany(`signup:${visitor(req)}`, 60, 60) || await tooMany(`signup-email:${fingerprint(emailKey(s.email))}`, 4, 60))
    return json({ error: "That's a lot of tries. Wait an hour, then try again." }, 429);
  const player = await getPlayer(); // so a guest's score follows them into the account
  if ((await signUp({ ...s, guestId: player?.guest ? player.id : null })) === "name-taken") return json({ fields: { username: "Someone already wears that name. Try another." } }, 409);
  after(() => flushOutbox(5));
  return json({ ok: true });
}
