import { z } from "zod";
import { clubs } from "@/lib/clubs";
import { fromOurSite, json, startSession } from "@/lib/http";
import { getPlayer } from "@/lib/players";
import { usernamePattern } from "@/lib/rules";
import { readToken } from "@/lib/tokens";
import { claimWithGoogle } from "@/lib/waitlist";
const shape = z.object({ token: z.string().max(600), username: z.string().trim().regex(usernamePattern, "Use 3 to 12 letters or numbers."), club: z.string().refine((id) => clubs.some((c) => c.id === id), "Pick a club."), otherClub: z.string().trim().max(40).optional(), ref: z.string().regex(usernamePattern).optional().catch(undefined) });
export async function POST(req: Request) {
  if (!fromOurSite(req)) return json({ error: "Reload the page and try again." }, 403);
  const p = shape.safeParse(await req.json().catch(() => null));
  if (!p.success) { const f = z.flattenError(p.error).fieldErrors; return json({ fields: { username: f.username?.[0], club: f.club?.[0] } }, 400); }
  const email = readToken("google", p.data.token);
  if (!email) return json({ error: "That took a while. Sign in with Google again." }, 410);
  const player = await getPlayer();
  const id = await claimWithGoogle({ ...p.data, email: Buffer.from(email, "base64url").toString(), guestId: player?.guest ? player.id : null });
  if (!id) return json({ fields: { username: "Someone already wears that name. Try another." } }, 409);
  await startSession(id);
  return json({ ok: true });
}
