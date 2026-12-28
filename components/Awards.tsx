import { badgeById } from "@/lib/badges";
import { clubById } from "@/lib/clubs";
import { levels } from "@/lib/score";
import { Shirt } from "./Shirt";
export function Certificate({ name, title, subject, level }: { name: string; title: string; subject: string; level: number }) {
  const need = levels[level - 1], club = subject.startsWith("club-") ? clubById(subject.slice(5)) : null;
  return <figure className="cert"><div><span className="muted">This is to certify that</span><span className="display who">{name}</span><span className="muted">has been awarded the {level === 1 ? "" : "degree of "}</span><span className="display what">{title}</span><span style={{ maxWidth: "28ch" }}>for {need.correct} correct answers{need.accuracy ? ` at ${need.accuracy}% or better` : ""}, and for never once blaming the referee.</span>{club && <Shirt club={club} outline="#0B5A3C" width={5} />}</div></figure>;
}
// One simple chalk drawing per badge, on a pennant.
const art: Record<string, string> = {
  "first-whistle": "M22 36h20a9 9 0 1 1-9 9v-4H22z M46 26v-6", "hat-trick": "M20 48h24M25 48V24h14v24", "perfect-10": "M22 24v24M34 24h8v24h-8z", "clean-sheet": "M20 24h24v22H20zM20 32h24M20 39h24M28 24v22M36 24v22",
  "speed-merchant": "M35 18 24 36h8l-3 14 12-19h-8z", "comeback-kid": "M22 46 32 34l6 5 8-15M46 24h-7M46 24v7", "match-winner": "M24 20h16v8a8 8 0 0 1-16 0zM32 36v8M25 48h14", "week-warrior": "M24 22h16L30 48", "month-machine": "M22 24h8l-5 8c8-1 8 14-3 14M36 24h7v22h-7z",
  century: "M20 26v20M26 26h7v20h-7zM38 26h7v20h-7z", recruiter: "M26 30a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 46c0-10 14-10 14 0M40 26v10M35 31h10", "founding-fan": "M23 48V20M23 21h20l-5 7 5 7H23", "club-captain": "M22 24h20v18H22zM35 29c-6-2-7 9 0 8",
  "campus-champion": "M32 22 18 29l14 7 14-7zM24 33v8c4 4 12 4 16 0v-8", graduate: "M25 20h14v20H25zM29 40v9l3-3 3 3v-9", "cup-player": "M24 20h16v8a8 8 0 0 1-16 0zM24 22h-5c0 6 3 8 6 8M40 22h5c0 6-3 8-6 8M32 36v8M26 48h12", "night-owl": "M38 22a13 13 0 1 0 6 20A15 15 0 0 1 38 22z", "last-gasp": "M32 48a13 13 0 1 0 0-26 13 13 0 0 0 0 26zM32 26v9h6M28 17h8",
};
export function Medal({ id, locked }: { id: string; locked?: boolean }) {
  const b = badgeById(id), hidden = locked && b?.secret;
  return <svg className="medal" viewBox="0 0 64 80" aria-hidden="true"><path d="M6 4h52v52L32 76 6 56z" fill={locked ? "none" : "#0B5A3C"} stroke={locked ? "#768C7E" : "#06291B"} strokeWidth="2.5" strokeDasharray={locked ? "5 4" : undefined} strokeLinejoin="round" />{!locked && <path d="M6 4h52v7H6z" fill="#FF9CC2" stroke="#06291B" strokeWidth="2.5" />}
    <path d={hidden ? "M26 28c0-9 13-9 13 0 0 6-7 5-7 11M32 45v1" : art[id] ?? art["first-whistle"]} fill="none" stroke={locked ? "#768C7E" : "#fff"} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
