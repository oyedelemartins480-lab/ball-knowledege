import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { site } from "@/lib/config";
import "./globals.css";
import "./game.css";
import "./night.css";
const body = localFont({ variable: "--body", src: [{ path: "../assets/sofia-sans-latin-400-normal.woff2", weight: "400" }, { path: "../assets/sofia-sans-latin-500-normal.woff2", weight: "500" }, { path: "../assets/sofia-sans-latin-700-normal.woff2", weight: "700" }] });
const display = localFont({ variable: "--display", src: "../assets/sofia-sans-extra-condensed-latin-800-normal.woff2", weight: "800" });
const description = "Three questions. See what you score, then claim your name. Free to play, no betting.";
export const metadata: Metadata = {
  metadataBase: new URL(site.url), title: { default: `${site.name}: you say you know ball? Prove it.`, template: `%s | ${site.name}` }, description,
  openGraph: { siteName: site.name, type: "website", images: [{ url: "/card/link/_", width: 1200, height: 630 }] }, twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#0B5A3C" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${body.variable} ${display.variable}`}><body>{children}</body></html>;
}
