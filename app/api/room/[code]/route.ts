import { json } from "@/lib/http";
import { roomState } from "@/lib/game";
import { getPlayer } from "@/lib/players";
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const state = await roomState((await params).code.slice(0, 8), await getPlayer());
    return state ? json(state) : json({ error: "gone" }, 404);
  } catch (e) { console.error("room state failed", e); return json({ error: "Something broke on our side." }, 500); }
}
