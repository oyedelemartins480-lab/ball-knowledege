import { fromOurSite, json, sessionId } from "@/lib/http";
import { requestBeta } from "@/lib/waitlist";
export async function POST(req: Request) {
  const id = await sessionId();
  if (!id || !fromOurSite(req)) return json({ error: "Open your page again from your email." }, 401);
  await requestBeta(id);
  return json({ ok: true });
}
