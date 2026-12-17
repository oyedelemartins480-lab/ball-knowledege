import type { Club } from "@/lib/clubs";
export const shape = {
  body: "M118 20 Q160 40 202 20 L256 40 Q280 50 288 76 L310 142 L262 160 L250 126 L250 300 L70 300 L70 126 L58 160 L10 142 L32 76 Q40 50 64 40 Z",
  left: "M64 40 Q40 50 32 76 L10 142 L58 160 L70 126 L84 34 Z",
  right: "M256 40 Q280 50 288 76 L310 142 L262 160 L250 126 L236 34 Z",
  collar: "M118 20 Q160 40 202 20 L196 14 Q160 30 124 14 Z",
};
export const nameSize = (n: string) => Math.min(52, Math.floor(333 / n.length)) /* always fits between the sleeves */;
export function Shirt({ club, name, outline = "#14141433", width = 2, className }: { club: Club; name?: string; outline?: string; width?: number; className?: string }) {
  return (
    <svg className={className} viewBox={name ? "0 0 320 262" : "0 0 320 304"} {...(name ? { role: "img", "aria-label": `Football shirt with ${name} and the number 10 on the back` } : { "aria-hidden": true })}>
      <path d={shape.body} fill={club.body} /><path d={shape.left} fill={club.sleeve} /><path d={shape.right} fill={club.sleeve} /><path d={shape.collar} fill={club.trim} />
      <path d={shape.body} fill="none" stroke={outline} strokeWidth={width} strokeLinejoin="round" />
      {name && <g className="display" textAnchor="middle" fill={club.text}><text x="160" y="100" fontSize={nameSize(name)} letterSpacing="1">{name.toUpperCase()}</text><text x="160" y="226" fontSize="158">10</text></g>}
    </svg>
  );
}
export const EmptyShirt = () => <svg viewBox="0 0 320 304" aria-hidden="true"><path d={shape.body} fill="none" stroke="#768C7E" strokeWidth="5" strokeDasharray="16 12" /></svg>;
