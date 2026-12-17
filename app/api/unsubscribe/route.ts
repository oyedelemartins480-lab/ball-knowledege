import { json } from "@/lib/http";
import { readToken } from "@/lib/tokens";
import { savePreferences } from "@/lib/waitlist";
// Gmail and others call this when someone taps "Unsubscribe" in their inbox.
export async function POST(req: Request) {
  const id = readToken("email", new URL(req.url).searchParams.get("t"));
  if (id) await savePreferences(id, { launch: false, cup: false, friends: false });
  return json({ ok: !!id }, id ? 200 : 410);
}
