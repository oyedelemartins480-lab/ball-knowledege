import { after } from "next/server";
import { z } from "zod";
import { fromOurSite, json, tooMany, visitor } from "@/lib/http";
import { flushOutbox } from "@/lib/outbox";
import { sendLoginLink } from "@/lib/waitlist";
export async function POST(req: Request) {
  if (!fromOurSite(req)) return json({ error: "Reload the page and try again." }, 403);
  const email = z.email().safeParse((await req.json().catch(() => ({}))).email?.trim?.());
  if (!email.success) return json({ error: "Enter an email like tobi@gmail.com." }, 400);
  if (await tooMany(`login:${visitor(req)}`, 30, 60)) return json({ error: "That's a lot of tries. Wait an hour, then try again." }, 429);
  await sendLoginLink(email.data);
  after(() => flushOutbox(3));
  return json({ ok: true }); // the same answer whether or not the email is on the list
}
