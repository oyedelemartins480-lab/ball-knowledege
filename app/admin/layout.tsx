import Link from "next/link";
import { Logo } from "@/components/Bits";
import { isAdmin } from "@/lib/http";
import { Login } from "./Login";
export const metadata = { title: "Staff", robots: { index: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const staff = await isAdmin();
  return <><header className="pitch"><div className="wrap top"><Logo /></div>{staff && <nav className="wrap pills" aria-label="Staff">{[["/admin", "Today"], ["/admin/questions", "Questions"], ["/admin/games", "Games"], ["/admin/players", "Players"], ["/admin/messages", "Messages"], ["/admin/setup", "Setup"], ["/admin/log", "Log"]].map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</nav>}</header>
    {staff ? <main className="wrap page prose">{children}</main> : <main className="narrow page"><h1>Staff only.</h1><Login /></main>}</>;
}
