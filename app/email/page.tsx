import { redirect } from "next/navigation";
import { Logo } from "@/components/Bits";
import { sessionId } from "@/lib/http";
import { readToken } from "@/lib/tokens";
import { getEntry } from "@/lib/waitlist";
import { Preferences } from "./Preferences";
export const metadata = { title: "Your emails", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const e = await getEntry(readToken("email", t) ?? (await sessionId()));
  if (!e) redirect("/find");
  return <><header className="pitch"><div className="narrow top"><Logo /></div></header>
    <main className="narrow page"><h1>Your emails</h1><p className="muted" style={{ marginTop: 10, overflowWrap: "anywhere" }}>For {e.email}. Your name stays held whatever you choose.</p>
      <Preferences token={t} start={{ launch: e.wants_launch, cup: e.wants_cup, friends: e.wants_friends }} /></main></>;
}
