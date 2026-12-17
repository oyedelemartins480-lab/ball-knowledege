import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Club } from "@/lib/clubs";
import { nameSize, shape } from "./Shirt";
// The shirt for pictures made on the server, where text has to be placed by hand.
const font = (f: string) => readFile(join(process.cwd(), "assets", f));
let files: Promise<[Buffer, Buffer]> | undefined;
export async function artFonts() {
  const [display, body] = await (files ??= Promise.all([font("sofia-sans-extra-condensed-latin-800-normal.woff"), font("sofia-sans-latin-700-normal.woff")]));
  return [{ name: "Display", data: display, weight: 800 as const }, { name: "Body", data: body, weight: 700 as const }];
}
export function Back({ club, name, w }: { club: Club; name: string; w: number }) {
  const u = w / 320, size = nameSize(name) * u;
  const text = (top: number, fontSize: number, t: string) => <div style={{ position: "absolute", top, left: 0, width: w, display: "flex", justifyContent: "center", fontFamily: "Display", fontSize, lineHeight: 1, color: club.text }}>{t}</div>;
  return <div style={{ position: "relative", display: "flex", width: w, height: 300 * u, flexShrink: 0 }}>
    <svg width={w} height={300 * u} viewBox="0 0 320 300" style={{ position: "absolute", top: 0, left: 0 }}><path d={shape.body} fill={club.body} /><path d={shape.left} fill={club.sleeve} /><path d={shape.right} fill={club.sleeve} /><path d={shape.collar} fill={club.trim} /></svg>
    {text(82 * u - size / 2, size, name.toUpperCase())}{text(172 * u - 79 * u, 158 * u, "10")}</div>;
}
