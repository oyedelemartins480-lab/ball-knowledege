import { json, tooMany, visitor } from "@/lib/http";
import { usernameFree } from "@/lib/waitlist";
export async function GET(req: Request) {
  if (await tooMany(`name:${visitor(req)}`, 600, 10)) return json({ free: null }, 429);
  return json({ free: await usernameFree(new URL(req.url).searchParams.get("u") ?? "") });
}
