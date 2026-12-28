import Link from "next/link";
import { site } from "@/lib/config";
export const Logo = ({ href = "/" }: { href?: string }) => <Link href={href} className="logo display">{site.name}</Link>;
/** A short message on a full green page. */
export function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="pitch" style={{ minHeight: "100dvh" }}><header className="wrap top"><Logo /></header><main className="narrow center"><h1>{title}</h1>{children}</main></div>;
}
export async function send(url: string, body?: unknown, method = "POST") {
  try {
    const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
  } catch {
    return { ok: false, status: 0, data: { error: "No connection. Check your network and tap again." } };
  }
}
