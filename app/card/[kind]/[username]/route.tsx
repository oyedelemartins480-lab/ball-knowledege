import { ImageResponse } from "next/og";
import { artFonts, Back } from "@/components/ShirtArt";
import { clubById } from "@/lib/clubs";
import { displayUrl, site } from "@/lib/config";
import { pool } from "@/lib/db";
import { gameByCode } from "@/lib/game";
import { resultBySlug } from "@/lib/tables";
import { pinned, topicById } from "@/lib/topics";
import { publicEntry } from "@/lib/waitlist";
// Every picture people share: a tall one for WhatsApp status, a wide one for link previews.
const G = "#0B5A3C", D = "#0A4F35", INK = "#06291B", PINK = "#FF9CC2", SOFT = "#D3EBDD";
type Art = { tall: boolean; name: string; club: string; lines: string[]; note: string; marks?: (boolean | null)[]; found: boolean };
const nth = (n: number) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th");

async function art(kind: string, id: string): Promise<Art | null> {
  if (kind === "status" || kind === "link") {
    const e = await publicEntry(id), name = e?.username ?? "YOU", club = e?.club_id ?? "chelsea";
    return kind === "link" ? { tall: false, name, club, lines: e ? [name, "is taken.", "Is yours?"] : ["You say you", "know ball?", "Prove it."], note: "Free to play. No betting.", found: !!e } : { tall: true, name, club, lines: ["My name is on", "the shirt."], note: "Is yours still free?", found: !!e };
  }
  if (kind === "result" || kind === "resultlink") {
    const r = await resultBySlug(id); if (!r) return null;
    const placed = r.place && r.field && r.field > 1 && r.kind !== "daily", lines = placed ? [r.place === 1 ? "I won." : `${nth(r.place!)} of ${r.field}.`, `${r.correct} out of ${r.total}.`] : [`${r.correct} out`, `of ${r.total}.`];
    return { tall: kind === "result", name: r.name, club: r.club, lines, note: pinned(r.pinned) ?? (r.kind === "daily" ? "Daily Ball Check" : r.topic === "mixed" ? "You say you know ball?" : topicById(r.topic).name), marks: r.marks ?? [], found: true };
  }
  const g = await gameByCode(id); if (!g) return null;
  const by = (await pool.query("select p.name, p.club_id, gp.correct from app.players p left join app.game_players gp on gp.player_id = p.id and gp.game_id = $2 where p.id = $1", [g.host_id, g.id])).rows[0] ?? { name: "YOU", club_id: "chelsea", correct: 0 };
  if (kind === "challenge") return { tall: false, name: by.name, club: by.club_id, lines: [`${by.correct} out of ${g.question_ids.length}.`, "Think you", "know more?"], note: topicById(g.topic).name === "Mixed bag" ? "Same questions, same clock" : topicById(g.topic).name, found: true };
  if (kind === "room") return { tall: false, name: by.name, club: by.club_id, lines: ["Room code", g.code], note: "Ten questions. One podium.", found: true };
  return null;
}
export async function GET(_: Request, { params }: { params: Promise<{ kind: string; username: string }> }) {
  const { kind, username } = await params, a = username.length <= 24 ? await art(kind, username) : null;
  if (!a) return new Response("Not found", { status: 404 });
  const [width, height] = a.tall ? [1080, 1920] : [1200, 630], name = a.name.slice(0, 12), club = clubById(a.club);
  const stripes = `linear-gradient(to right, ${Array.from({ length: 8 }, (_, i) => `${i % 2 ? D : G} ${i * 12.5}%, ${i % 2 ? D : G} ${(i + 1) * 12.5}%`).join(", ")})`;
  const base = { width, height, display: "flex", overflow: "hidden", backgroundImage: stripes, color: "#fff", fontFamily: "Body" } as const;
  const longest = Math.max(...a.lines.map((l) => l.length)), wide = Math.min(a.lines.length > 2 ? 142 : 178, Math.floor(1400 / longest)), tall = Math.min(230, Math.floor(2500 / longest));
  const dots = (s: number) => a.marks && <div style={{ display: "flex", gap: s / 4 }}>{a.marks.map((m, i) => <div key={i} style={{ width: s, height: s, borderRadius: s, display: "flex", backgroundColor: m ? PINK : "transparent", border: `${Math.round(s / 9)}px solid ${m ? PINK : "#8FBDA6"}` }} />)}</div>;
  const image = !a.tall ? <div style={{ ...base, justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640, padding: "54px 0 50px 64px" }}>
        <div style={{ display: "flex", fontFamily: "Display", fontSize: 48, lineHeight: 1 }}>{site.name}</div>
        <div style={{ display: "flex", flexDirection: "column", fontFamily: "Display", fontSize: wide, lineHeight: 0.92 }}>{a.lines.map((l, i) => <span key={i}>{l}</span>)}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>{dots(34)}<span style={{ fontSize: 32, color: SOFT }}>{a.note}</span></div></div>
      <div style={{ display: "flex", width: 560, paddingTop: 125 }}><Back club={club} name={name} w={530} /></div></div>
    : <div style={{ ...base, flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 150, fontFamily: "Display", fontSize: tall, lineHeight: 0.9 }}>{a.lines.map((l, i) => <span key={i}>{l}</span>)}</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26, margin: "26px 0 40px", fontSize: 48, color: SOFT }}><span>{a.note}</span>{dots(a.marks && a.marks.length > 5 ? 58 : 84)}</div>
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}><Back club={club} name={name} w={1010} /></div>
      <div style={{ display: "flex", height: 280, width: 1080, padding: "80px 70px 0", justifyContent: "space-between", alignItems: "flex-start", backgroundColor: PINK, color: INK }}><span style={{ fontFamily: "Display", fontSize: 88, lineHeight: 1 }}>{site.name}</span><span style={{ fontSize: displayUrl.length > 18 ? 34 : 42, paddingTop: 22 }}>{displayUrl}</span></div></div>;
  return new ImageResponse(image, { width, height, fonts: await artFonts(), headers: { "Cache-Control": a.found ? "public, max-age=300, s-maxage=86400" : "public, max-age=60" } });
}
