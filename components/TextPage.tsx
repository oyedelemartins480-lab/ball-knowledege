import Link from "next/link";
import { Logo } from "./Bits";
export function TextPage({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return <><header className="pitch"><div className="narrow text top"><Logo /></div><div className="narrow text pagehead"><h1>{title}</h1>{intro && <p className="soft">{intro}</p>}</div></header><main className="narrow text page prose">{children}<nav className="foot muted" aria-label="More">{[["/how-it-works", "How it works"], ["/help", "Help"], ["/rules", "Rules"], ["/terms", "Terms"], ["/privacy", "Privacy"], ["/about", "About"]].map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</nav></main></>;
}
export const Sections = ({ list }: { list: [string, React.ReactNode][] }) => <>{list.map(([h, t]) => <section key={h}><h2>{h}</h2><p>{t}</p></section>)}</>;
