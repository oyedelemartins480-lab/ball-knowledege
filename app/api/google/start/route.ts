import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { site } from "@/lib/config";
import { authUrl, googleOn } from "@/lib/google";
import { signToken } from "@/lib/tokens";
export async function GET() {
  if (!googleOn()) return Response.redirect(`${site.url}/find`, 302);
  const state = signToken("oauth", randomBytes(16).toString("base64url"));
  (await cookies()).set("bk_oauth", state, { httpOnly: true, secure: site.url.startsWith("https"), sameSite: "lax", path: "/api/google", maxAge: 900 });
  return new Response(null, { status: 302, headers: { Location: authUrl(state), "Cache-Control": "no-store" } });
}
