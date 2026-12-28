import { fromOurSite, json, startSession, tooMany, visitor } from "@/lib/http";
import { same } from "@/lib/tokens";
export async function POST(req: Request) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!fromOurSite(req) || !expected || expected.length < 12) return json({ error: "Admin sign-in is not set up." }, 403);
  // Without the database we can't count wrong guesses, so nobody signs in. Say why, because this is the first thing to go wrong on a new site.
  const blocked = await tooMany(`admin:${visitor(req)}`, 8, 60).catch((e) => { console.error("database not reachable", (e as Error).message); return null; });
  if (blocked === null) return json({ error: "The database isn't connected. Check DATABASE_URL in Vercel, then redeploy." }, 503);
  if (blocked) return json({ error: "Too many tries. Wait an hour." }, 429);
  const { password } = await req.json().catch(() => ({}));
  if (typeof password !== "string" || !same(password, expected)) return json({ error: "Wrong password." }, 401);
  await startSession("staff", "admin");
  return json({ ok: true });
}
