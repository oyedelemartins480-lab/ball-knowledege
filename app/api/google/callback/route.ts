import { cookies } from "next/headers";
import { site } from "@/lib/config";
import { googleEmail, googleOn } from "@/lib/google";
import { startSession } from "@/lib/http";
import { readToken, same, signToken } from "@/lib/tokens";
import { confirm, entryByEmail } from "@/lib/waitlist";
const go = (path: string) => new Response(null, { status: 302, headers: { Location: site.url + path, "Cache-Control": "no-store" } });
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, jar = await cookies(), state = jar.get("bk_oauth")?.value;
  jar.delete({ name: "bk_oauth", path: "/api/google" });
  // The state must match the cookie from this browser, or somebody else started this sign-in.
  if (!googleOn() || !state || !same(state, q.get("state") ?? "") || !readToken("oauth", state) || !q.get("code")) return go("/find?why=google");
  const email = await googleEmail(q.get("code")!).catch(() => null);
  if (!email) return go("/find?why=google");
  const entry = await entryByEmail(email);
  if (!entry) return go(`/claim?t=${signToken("google", Buffer.from(email).toString("base64url"))}`);
  await confirm(entry.id); // Google has already proved the address is theirs
  await startSession(entry.id);
  return go("/home");
}
