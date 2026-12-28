// The rules of the game, as plain functions. No database, no clock: easy to test.
export const timing = { countdown: 4000, answer: 15000, grace: 800, reveal: 6500, early: 1000, publicWait: 20000 } as const;
export const questionsPerGame = 10, questionsPerDay = 5;

export function points(correct: boolean, ms: number, run: number) {
  if (!correct) return 0;
  const speed = Math.round(500 * Math.max(0, 1 - ms / timing.answer));
  return 500 + speed + (run >= 3 ? 100 : 0); // the bonus starts at the third right answer in a row
}

export const tiers = [
  { id: "grassroots", name: "Grassroots", xp: 0, colour: "#8C968F" },
  { id: "academy", name: "Academy", xp: 500, colour: "#1E9E62" },
  { id: "sunday-league", name: "Sunday League", xp: 2000, colour: "#B4693A" },
  { id: "pro", name: "Pro", xp: 6000, colour: "#A9B4BD" },
  { id: "captain", name: "Captain", xp: 15000, colour: "#E0B030" },
  { id: "legend", name: "Legend", xp: 35000, colour: "#7FD1DE" },
] as const;
export const goat = { id: "goat", name: "GOAT", colour: "#FF9CC2" };
export const tierOf = (xp: number) => [...tiers].reverse().find((t) => xp >= t.xp)!;
export function rankProgress(xp: number) {
  const now = tierOf(xp), next = tiers[tiers.findIndex((t) => t.id === now.id) + 1];
  return { now, next, left: next ? next.xp - xp : 0, share: next ? (xp - now.xp) / (next.xp - now.xp) : 1 };
}

export type Kind = "daily" | "solo" | "challenge" | "private" | "public" | "showdown";
export const isRoom = (k: Kind) => k === "private" || k === "public" || k === "showdown";
export const soloCap = 1000; // solo practice can't out-earn real games in a day
export function xpFor(g: { kind: Kind; score: number; answered: number; place: number; field: number; soloToday: number }) {
  if (!g.answered) return 0; // joining and walking away earns nothing
  const base = 20 + Math.round(g.score / 20);
  if (g.kind === "solo") return Math.max(0, Math.min(Math.round(base / 2), soloCap - g.soloToday));
  const podium = isRoom(g.kind) && g.field >= 4 ? [0, 100, 60, 40][g.place] ?? 0 : 0;
  return base + podium + (g.kind === "daily" ? 50 : 0);
}

const dayNumber = (d: string) => Date.parse(d + "T00:00:00Z") / 86400000;
export type Streak = { streak: number; longest: number; last: string | null; freezes: number };
/** One freeze is earned at every fifth day in a row. It covers one missed day, and you hold one at most. */
export function nextStreak(s: Streak, today: string): Streak & { event: "same" | "started" | "grew" | "saved" | "lost"; frozenDay?: string } {
  const gap = s.last ? dayNumber(today) - dayNumber(s.last) : Infinity;
  if (gap <= 0) return { ...s, event: "same" };
  let { streak, freezes } = s, event: "started" | "grew" | "saved" | "lost" = "grew", frozenDay: string | undefined;
  if (gap === 1) streak++;
  else if (gap === 2 && freezes > 0 && streak > 0) { streak++; freezes--; event = "saved"; frozenDay = new Date((dayNumber(today) - 1) * 86400000).toISOString().slice(0, 10); }
  else { event = streak > 1 ? "lost" : "started"; streak = 1; }
  if (streak % 5 === 0) freezes = 1;
  return { streak, longest: Math.max(s.longest, streak), last: today, freezes, event, frozenDay };
}
export const streakMilestones = [3, 7, 14, 30, 100, 365];
/** What the streak is worth right now: yesterday still counts, and a freeze covers one more day. */
export function liveStreak(s: Streak, today: string) {
  const gap = s.last ? dayNumber(today) - dayNumber(s.last) : Infinity;
  return gap <= 1 || (gap === 2 && s.freezes > 0) ? s.streak : 0;
}

/** Elo for a room: each player is compared with everyone else in it. */
export function ratingChanges(players: { id: string; rating: number; games: number; place: number }[]) {
  const n = players.length;
  return new Map(players.map((p) => {
    if (n < 2) return [p.id, 0];
    let expected = 0, actual = 0;
    for (const o of players) if (o !== p) {
      expected += 1 / (1 + 10 ** ((o.rating - p.rating) / 400));
      actual += o.place > p.place ? 1 : o.place === p.place ? 0.5 : 0;
    }
    const k = p.games < 10 ? 64 : 32; // the first ten games move faster
    return [p.id, Math.round((k * (actual - expected)) / (n - 1))];
  }));
}

export const levels = [
  { level: 1, name: "Certificate", short: "Certificate in", correct: 25, accuracy: 0, hard: 0 },
  { level: 2, name: "B.Sc.", short: "B.Sc.", correct: 100, accuracy: 60, hard: 0 },
  { level: 3, name: "M.Sc.", short: "M.Sc.", correct: 300, accuracy: 70, hard: 30 },
  { level: 4, name: "PhD", short: "PhD", correct: 750, accuracy: 80, hard: 150 },
] as const;
export function degreeLevel(p: { answered: number; correct: number; hard: number }) {
  const accuracy = p.answered ? (100 * p.correct) / p.answered : 0;
  return levels.filter((l) => p.correct >= l.correct && accuracy >= l.accuracy && p.hard >= l.hard).at(-1)?.level ?? 0;
}

export const grid = (marks: (boolean | null)[]) => marks.map((m) => (m === null ? "⬛" : m ? "🟩" : "🟥")).join("");
