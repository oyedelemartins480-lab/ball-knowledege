import { fromOurSite, isAdmin, json } from "@/lib/http";
import { importQuestions, log } from "@/lib/staff";
export const maxDuration = 60;
export async function POST(req: Request) {
  if (!fromOurSite(req) || !(await isAdmin())) return json({ error: "Sign in again." }, 401);
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body) || body.length > 200) return json({ error: "That isn't a question file." }, 400);
  const r = await importQuestions(body);
  await log("import", "", `${r.added} added, ${r.repeated} repeated, ${r.bad.length} rejected`);
  return json(r);
}
