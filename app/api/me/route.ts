import { after } from "next/server";
import { endSession, fromOurSite, json, sessionId } from "@/lib/http";
import { flushOutbox } from "@/lib/outbox";
import { deleteEntry } from "@/lib/waitlist";
export async function DELETE(req: Request) {
  const id = await sessionId();
  if (!id || !fromOurSite(req)) return json({ error: "Open your page again from your email." }, 401);
  await deleteEntry(id);
  await endSession();
  after(() => flushOutbox(2));
  return json({ ok: true });
}
