import { ImageResponse } from "next/og";
import { artFonts, Back } from "@/components/ShirtArt";
import { clubById } from "@/lib/clubs";
import { usernamePattern } from "@/lib/rules";
import { same, signPath } from "@/lib/tokens";
// The drawn half of each email: chalk lines, shirts and the headline in our own
// typeface, which most inboxes refuse to load. The background is see-through so
// the mown grass behind the email carries on without a join.
const W = 1080, chalk = "rgba(255,255,255,0.92)", pink = "#FF9CC2", ink = "#06291B";
const line = { fill: "none", stroke: chalk, strokeWidth: 6 } as const;
const corners = <><path d="M0 44 A44 44 0 0 0 44 0" {...line} /><path d={`M${W - 44} 0 A44 44 0 0 0 ${W} 44`} {...line} /></>;
const ball = ({ x, y, r }: { x: number; y: number; r: number }) => {
  const at = (k: number, d: number) => { const a = (k * 72 - 90) * Math.PI / 180; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; };
  const five = [0, 1, 2, 3, 4];
  return <g><ellipse cx={x + r * 0.16} cy={y + r * 0.2} rx={r} ry={r} fill="rgba(6,41,27,0.35)" /><circle cx={x} cy={y} r={r} fill="#fff" />
    <path d={`M${five.map((k) => at(k, r * 0.4).join(" ")).join(" L")} Z`} fill={ink} />
    {five.map((k) => <path key={k} d={`M${at(k, r * 0.4).join(" ")} L${at(k, r * 0.74).join(" ")}`} stroke={ink} strokeWidth={r * 0.08} />)}
    {five.map((k) => { const a = k * 72 - 90, p = (d: number, o: number) => { const t = (a + o) * Math.PI / 180; return `${x + Math.cos(t) * d} ${y + Math.sin(t) * d}`; }; return <path key={k} d={`M${p(r * 0.72, 0)} L${p(r * 0.86, 22)} A${r} ${r} 0 0 0 ${p(r * 0.86, -22)} Z`} fill={ink} />; })}
    <circle cx={x} cy={y} r={r} fill="none" stroke={ink} strokeWidth={r * 0.06} /></g>;
};
const centre = ({ y, r, spot = true }: { y: number; r: number; spot?: boolean }) => <><path d={`M0 ${y} H${W}`} {...line} /><circle cx={W / 2} cy={y} r={r} {...line} />{spot && <circle cx={W / 2} cy={y} r={9} fill={chalk} />}</>;
type Scene = { h: number; pitch: React.ReactNode; words: string[]; size: number; top: number; left?: boolean; color?: string; shirts?: { name: string; club: string; w: number; x: number; y: number; cut?: number }[]; front?: React.ReactNode };

function scene(id: string, name: string, q: URLSearchParams): Scene | null {
  const me = { name, club: q.get("c") ?? "other" }, long = name.length > 8;
  switch (id) {
    case "penalty": return { h: 800, pitch: <>{corners}<path d="M180 0 V330 H900 V0 M350 0 V120 H730 V0" {...line} /><path d="M408 330 A150 150 0 0 0 672 330" {...line} /><path d="M440 0 V26 H640 V0" fill={chalk} /></>, words: ["One kick and", `${name} is yours.`], size: long ? 138 : 158, top: 500, front: ball({ x: 540, y: 232, r: 56 }) };
    case "centre": return { h: 900, pitch: <>{corners}{centre({ y: 310, r: 245, spot: false })}</>, words: ["You're already", "on the pitch."], size: 166, top: 590, shirts: [{ ...me, w: 380, x: 350, y: 130 }] };
    case "held": return { h: 1050, pitch: <>{corners}{centre({ y: 775, r: 300, spot: false })}</>, words: [`${name}`, "is yours."], size: long ? 176 : 200, top: 44, shirts: [{ ...me, w: 620, x: 230, y: 530, cut: 520 }] };
    case "pass": { const f = { name: q.get("f") ?? "", club: q.get("fc") ?? "other" };
      return { h: 820, pitch: <>{corners}{centre({ y: 330, r: 210 })}<path d="M330 190 C430 60 650 60 735 170" fill="none" stroke={pink} strokeWidth={8} strokeDasharray="4 22" strokeLinecap="round" /></>, words: [`${f.name} is in.`], size: f.name.length > 8 ? 176 : 216, top: 610, shirts: [{ ...me, w: 350, x: 90, y: 200 }, { ...f, w: 350, x: 640, y: 200 }], front: ball({ x: 560, y: 88, r: 38 }) }; }
    case "front-three": { const t = (q.get("t") ?? "").split(",").slice(0, 3).map((p) => p.split(":"));
      const at = [[60, 190], [375, 70], [690, 190]];
      return { h: 900, pitch: <>{corners}<path d="M180 0 V250 H900 V0" {...line} /><path d="M408 250 A150 150 0 0 0 672 250" {...line} /></>, words: ["Your front three", "is complete."], size: 158, top: 580, shirts: t.map(([n, c], i) => ({ name: n, club: c ?? "other", w: 330, x: at[i][0], y: at[i][1] })) }; }
    case "corner": return { h: 820, pitch: <><path d="M0 300 A300 300 0 0 0 300 0" {...line} /><path d="M1036 0 A44 44 0 0 0 1080 44" {...line} /></>, words: ["You start", "early."], size: 196, top: 420, left: true, front: <><path d="M34 34 L34 250" stroke="#fff" strokeWidth={12} strokeLinecap="round" /><path d="M40 40 L210 92 L40 146 Z" fill={pink} />{ball({ x: 262, y: 262, r: 58 })}</> };
    case "kick-off": return { h: 900, pitch: <>{corners}{centre({ y: 320, r: 250 })}</>, words: ["Kick-off."], size: 290, top: 600, front: ball({ x: 540, y: 320, r: 96 }) };
    case "cup": return { h: 670, pitch: corners, words: [/^\d\d?\/\d\d?$/.test(q.get("d") ?? "") ? q.get("d")! : "Today", "Cup day."], size: 320, top: 40, color: pink };
    case "full-time": return { h: 640, pitch: <>{corners}{centre({ y: 210, r: 150 })}</>, words: ["Full time."], size: 220, top: 390 };
  }
  return null;
}
const ok = (n: string) => usernamePattern.test(n);
export async function GET(req: Request, { params }: { params: Promise<{ scene: string; name: string }> }) {
  const { scene: id, name } = await params, url = new URL(req.url), given = url.searchParams.get("s") ?? "";
  url.searchParams.delete("s");
  if (!ok(name) || !same(given, signPath(`${url.pathname}${url.search}`))) return new Response("Not found", { status: 404 });
  const s = scene(id, name, url.searchParams);
  if (!s) return new Response("Not found", { status: 404 });
  return new ImageResponse(
    <div style={{ position: "relative", display: "flex", width: W, height: s.h, color: "#fff" }}>
      <svg width={W} height={s.h} viewBox={`0 0 ${W} ${s.h}`} style={{ position: "absolute", top: 0, left: 0 }}>{s.pitch}</svg>
      {s.shirts?.filter((x) => ok(x.name)).map((x, i) => <div key={i} style={{ position: "absolute", left: x.x, top: x.y, display: "flex", width: x.w, height: x.cut ?? x.w * 0.94, overflow: "hidden" }}><Back club={clubById(x.club)} name={x.name} w={x.w} /></div>)}
      {s.front && <svg width={W} height={s.h} viewBox={`0 0 ${W} ${s.h}`} style={{ position: "absolute", top: 0, left: 0 }}>{s.front}</svg>}
      <div style={{ position: "absolute", top: s.top, left: 0, width: W, display: "flex", flexDirection: "column", alignItems: s.left ? "flex-start" : "center", paddingLeft: s.left ? 74 : 0, fontFamily: "Display", fontSize: s.size, lineHeight: 0.9 }}>
        {s.words.map((w, i) => <span key={w} style={id === "cup" ? { fontSize: i ? 200 : 400, color: i ? "#fff" : pink } : {}}>{w}</span>)}</div>
    </div>,
    { width: W, height: s.h, fonts: await artFonts(), headers: { "Cache-Control": "public, max-age=31536000, immutable" } });
}
