import { ImageResponse } from "next/og";
import { artFonts, Back } from "@/components/ShirtArt";
import { clubById } from "@/lib/clubs";
import { displayUrl, site } from "@/lib/config";
import { publicEntry } from "@/lib/waitlist";
const G = "#0B5A3C", D = "#0A4F35", INK = "#06291B";
const sizes = { status: [1080, 1920], link: [1200, 630] } as const;
export async function GET(_: Request, { params }: { params: Promise<{ kind: string; username: string }> }) {
  const { kind, username } = await params;
  if (!(kind in sizes)) return new Response("Not found", { status: 404 });
  const [width, height] = sizes[kind as keyof typeof sizes];
  const e = await publicEntry(username);
  const name = e?.username ?? "YOU", club = clubById(e?.club_id ?? "chelsea");
  const stripes = `linear-gradient(to right, ${Array.from({ length: 8 }, (_, i) => `${i % 2 ? D : G} ${i * 12.5}%, ${i % 2 ? D : G} ${(i + 1) * 12.5}%`).join(", ")})`;
  const base = { width, height, display: "flex", overflow: "hidden", backgroundImage: stripes, color: "#fff", fontFamily: "Body" } as const;
  const image = kind === "link" ? <div style={{ ...base, justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640, padding: "58px 0 54px 64px" }}>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 48, lineHeight: 1 }}>{site.name}</div>
          <div style={{ display: "flex", flexDirection: "column", fontFamily: "Display", fontSize: name.length > 9 ? 120 : 142, lineHeight: 0.92 }}>{(e ? [name, "is taken.", "Is yours?"] : ["You say you", "know ball?", "Prove it."]).map((l) => <span key={l}>{l}</span>)}</div>
          <div style={{ display: "flex", fontSize: 32, color: "#D3EBDD" }}>Claim yours before someone else does.</div></div>
        <div style={{ display: "flex", width: 560, paddingTop: 125 }}><Back club={club} name={name} w={530} /></div></div>
    : <div style={{ ...base, flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 170, fontFamily: "Display", fontSize: 196, lineHeight: 0.9 }}><span>My name is on</span><span>the shirt.</span></div>
        <div style={{ display: "flex", margin: "26px 0 44px", fontSize: 48, color: "#D3EBDD" }}>Is yours still free?</div>
        <div style={{ display: "flex", height: 780, overflow: "hidden" }}><Back club={club} name={name} w={1010} /></div>
        <div style={{ display: "flex", flex: 1, width: 1080, padding: "90px 70px 0", justifyContent: "space-between", alignItems: "flex-start", backgroundColor: "#FF9CC2", color: INK }}><span style={{ fontFamily: "Display", fontSize: 88, lineHeight: 1 }}>{site.name}</span><span style={{ fontSize: displayUrl.length > 18 ? 34 : 42, paddingTop: 22 }}>{displayUrl}</span></div></div>;
  return new ImageResponse(image, { width, height, fonts: await artFonts(),
    headers: { "Cache-Control": e ? "public, max-age=300, s-maxage=3600" : "public, max-age=60" } });
}
