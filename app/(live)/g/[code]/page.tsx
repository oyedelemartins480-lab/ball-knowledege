import { notFound, redirect } from "next/navigation";
import { Solo } from "@/components/game/Solo";
import { site } from "@/lib/config";
import { gameByCode } from "@/lib/game";
import { getPlayer } from "@/lib/players";
import { isRoom } from "@/lib/score";
export const metadata = { title: "Game on", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params, [g, me] = [await gameByCode(code), await getPlayer()];
  if (!g) notFound();
  if (isRoom(g.kind)) redirect(`/r/${g.code}`);
  if (!me) redirect(g.kind === "challenge" ? `/c/${g.code}` : "/daily");
  return <Solo code={g.code} base={site.url} guest={me.guest} name={me.name} />;
}
