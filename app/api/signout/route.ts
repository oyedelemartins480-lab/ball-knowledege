import { endSession, fromOurSite, json } from "@/lib/http";
export async function POST(req: Request) {
  if (!fromOurSite(req)) return json({ error: "Reload the page." }, 403);
  await endSession();
  return new Response(null, { status: 303, headers: { Location: "/" } });
}
