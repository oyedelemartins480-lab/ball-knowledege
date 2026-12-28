import Link from "next/link";
import { clubById } from "@/lib/clubs";
import type { Line } from "@/lib/tables";
import { pinned } from "@/lib/topics";
import { Shirt } from "./Shirt";
export function TableRows({ rows, unit, up = 0, down = Infinity }: { rows: Line[]; unit: string; up?: number; down?: number }) {
  return <ol className="table">{rows.map((r, i) => <li key={i} className={`${r.me ? "me" : ""}${r.place <= up ? " up" : r.place > down ? " down" : ""}`}><span className="display">{r.place}</span><Shirt club={clubById(r.club)} width={6} outline="#4A4A4A" /><span className="who">{r.link ? <Link href={r.me ? "/me" : `/u/${r.name.toLowerCase()}`}><b>{r.me ? "You" : r.name}</b></Link> : <b className="muted">{r.name}</b>}{r.link && pinned(r.note ?? null) && <small>{pinned(r.note ?? null)}</small>}</span><span className="num"><b>{r.value.toLocaleString("en-NG")}</b> <small>{unit}</small></span></li>)}</ol>;
}
