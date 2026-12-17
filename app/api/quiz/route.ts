import { z } from "zod";
import { fromOurSite, json, tooMany, visitor } from "@/lib/http";
import { checkAnswer, newQuiz } from "@/lib/quiz";
const uuid = z.uuid();
export async function GET(req: Request) {
  if (await tooMany(`quiz:${visitor(req)}`, 600, 60)) return json({ quiz: null }, 429);
  const seen = (new URL(req.url).searchParams.get("seen") ?? "").split(",").filter((s) => uuid.safeParse(s).success).slice(0, 60);
  return json({ quiz: await newQuiz(seen) });
}
const shape = z.object({ token: z.string().max(600), n: z.number().int().min(0).max(2), pick: z.number().int().min(0).max(3).nullable() });
export async function POST(req: Request) {
  if (!fromOurSite(req)) return json({ error: "Reload the page." }, 403);
  const p = shape.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Reload the page." }, 400);
  if (await tooMany(`quiz-answer:${visitor(req)}`, 2000, 60)) return json({ error: "Wait a moment." }, 429);
  const r = await checkAnswer(p.data.token, p.data.n, p.data.pick);
  return r ? json(r) : json({ error: "This quiz has expired." }, 410);
}
