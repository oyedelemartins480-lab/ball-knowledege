import Link from "next/link";
import { Logo } from "@/components/Bits";
import { Pwa, Tabs } from "@/components/Client";
import { Gate } from "@/components/Gate";
import { getPlayer } from "@/lib/players";
import { unread } from "@/lib/tables";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await getPlayer(), n = me ? await unread(me.id) : 0;
  return <Gate><div className="night"><div className="pitch app">
    <header className="wrap top"><Logo href="/home" /><div className="topright">{me && !me.guest ? <Link href="/notices" aria-label={n ? `Notices, ${n} new` : "Notices"} className="bell"><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v4l-2 4h16l-2-4V9a6 6 0 0 0-6-6zM10 19a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>{n > 0 && <i>{n > 9 ? "9+" : n}</i>}</Link> : <Link href="/find">Sign in</Link>}</div></header>
    {children}
  </div><Tabs /></div><Pwa /></Gate>;
}
