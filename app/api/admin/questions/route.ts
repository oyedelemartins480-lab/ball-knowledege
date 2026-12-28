import { z } from "zod";
import { categories } from "@/lib/topics";
import { log } from "@/lib/staff";
import { pool } from "@/lib/db";
import { fromOurSite, isAdmin, json } from "@/lib/http";
const shape = z.object({
  id: z.uuid(), action: z.enum(["approve", "reject"]), reviewer: z.string().trim().min(2).max(40),
  text: z.string().trim().min(10).max(240), options: z.array(z.string().trim().min(1).max(60)).length(4), correct: z.number().int().min(1).max(4), fact: z.string().trim().max(160),
  category: z.enum(categories.map((c) => c.id) as [string, ...string[]]), club: z.string().max(20).nullable(), difficulty: z.number().int().min(1).max(3), source: z.url().max(400).refine((u) => /^https?:/.test(u)),
});
export async function POST(req: Request) {
  if (!fromOurSite(req) || !(await isAdmin())) return json({ error: "Sign in again." }, 401);
  const p = shape.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Fill in your name, the question and all four options." }, 400);
  const q = p.data;
  if (new Set(q.options.map((o) => o.toLowerCase())).size < 4) return json({ error: "Two options are the same." }, 400);
  await pool.query(`update app.questions set status=$2, reviewed_by=$3, reviewed_at=now(), text=$4, options=$5, correct_option=$6, fact=nullif($7,''), category=$8, club_id=(select id from app.clubs where id=$9 and id<>'other'), difficulty=$10, source_url=$11 where id=$1`,
    [q.id, q.action === "approve" ? "live" : "pulled", q.reviewer, q.text, q.options, q.correct, q.fact, q.category, q.club, q.difficulty, q.source]);
  if (q.action === "approve") await pool.query("update app.question_reports set resolved_at = now() where question_id = $1 and resolved_at is null", [q.id]);
  await log(`question ${q.action}`, q.id, q.reviewer);
  return json({ ok: true });
}
