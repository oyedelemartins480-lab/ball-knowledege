import { after } from "next/server";
import { fromOurSite, json, startSession } from "@/lib/http";
import { flushOutbox } from "@/lib/outbox";
import { readToken } from "@/lib/tokens";
import { confirm } from "@/lib/waitlist";
export async function POST(req: Request) {
  if (!fromOurSite(req)) return json({ error: "Open the link from your email again." }, 403);
  const { token, kind } = await req.json().catch(() => ({}));
  const id = readToken(kind === "login" ? "login" : "confirm", token);
  const entry = id ? await confirm(id) : null;
  if (!entry) return json({ error: "expired" }, 410);
  await startSession(entry.id);
  after(() => flushOutbox(5));
  return json({ ok: true });
}
