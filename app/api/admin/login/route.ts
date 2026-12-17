import { fromOurSite, json, startSession, tooMany, visitor } from "@/lib/http";
import { same } from "@/lib/tokens";
export async function POST(req: Request) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!fromOurSite(req) || !expected || expected.length < 12) return json({ error: "Admin sign-in is not set up." }, 403);
  if (await tooMany(`admin:${visitor(req)}`, 8, 60)) return json({ error: "Too many tries. Wait an hour." }, 429);
  const { password } = await req.json().catch(() => ({}));
  if (typeof password !== "string" || !same(password, expected)) return json({ error: "Wrong password." }, 401);
  await startSession("staff", "admin");
  return json({ ok: true });
}
