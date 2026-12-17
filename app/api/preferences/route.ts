import { z } from "zod";
import { fromOurSite, json, sessionId } from "@/lib/http";
import { readToken } from "@/lib/tokens";
import { savePreferences } from "@/lib/waitlist";
const shape = z.object({ token: z.string().nullish(), launch: z.boolean(), cup: z.boolean(), friends: z.boolean() });
export async function POST(req: Request) {
  if (!fromOurSite(req)) return json({ error: "Reload the page and try again." }, 403);
  const p = shape.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Reload the page and try again." }, 400);
  const id = readToken("email", p.data.token) ?? (await sessionId());
  if (!id || !(await savePreferences(id, p.data))) return json({ error: "This link has stopped working. Open the one in your latest email." }, 410);
  return json({ ok: true });
}
