import { clubs } from "./clubs";
import { pool } from "./db";
import { publicName, type Player } from "./players";
import { addDays, lagosDay, weekOf } from "./time";
export type Line = { place: number; name: string; club: string; value: number; me: boolean; link: boolean; note?: string | null };
type Scope = { club?: string; school?: string };
const scope = (s: Scope, from: number) => ({ sql: `${s.club ? ` and p.club_id = $${from}` : ""}${s.school ? ` and p.school_id = $${from}` : ""}`, args: [s.club ?? s.school].filter(Boolean) as string[] });
/** Top 50, plus your own row wherever you are. */
export async function playersTable(by: "week" | "all" | "rating", me: Player | null, s: Scope = {}): Promise<Line[]> {
  const f = scope(s, 3), value = by === "all" ? "p.xp" : by === "rating" ? "p.rating" : "w.xp";
  const from = by === "week" ? "app.player_weeks w join app.players p on p.id = w.player_id and w.week = $2" : "app.players p";
  const rows = (await pool.query(
    `with t as (select p.id, ${publicName} name, p.club_id club, ${value} "value", p.show_name and p.under_18 is false link, p.pinned_degree note, rank() over (order by ${value} desc)::int place
       from ${from} where not p.guest and (p.suspended_until is null or p.suspended_until < now()) and $2::date is not null ${by === "rating" ? "and p.rated_games >= 10" : `and ${value} > 0`}${f.sql})
     select *, id = $1 me from t where place <= 50 or id = $1 order by place, name limit 60`, [me?.id ?? null, weekOf(), ...f.args])).rows;
  return rows.map(({ id: _, ...r }) => ({ ...r, name: r.me ? me!.name : r.name, link: r.link || r.me }));
}
export const fewestPlayers = 3; // a club or school needs this many players to be ranked, so one ace can't carry a table alone
/** Average points per question this week, so a big fanbase has no head start. */
export async function clubWars(me: Player | null) {
  const rows = (await pool.query("select p.club_id id, count(*)::int players, round(sum(w.score)::numeric / sum(w.games))::int value from app.player_weeks w join app.players p on p.id = w.player_id where w.week = $1 and p.club_id <> 'other' group by 1", [weekOf()])).rows;
  const all = clubs.filter((c) => c.id !== "other").map((c) => { const r = rows.find((x) => x.id === c.id); return { club: c, players: (r?.players ?? 0) as number, value: r && r.players >= fewestPlayers ? (r.value as number) : null, me: me?.club_id === c.id }; });
  return all.sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || b.players - a.players);
}
export async function schoolWars(me: Player | null) {
  return (await pool.query<{ id: string; name: string; players: number; value: number | null; me: boolean }>(
    `select s.id, s.name, count(*)::int players, case when count(*) >= $2 then round(sum(w.score)::numeric / sum(w.games))::int end "value", s.id = $3 me
     from app.player_weeks w join app.players p on p.id = w.player_id join app.schools s on s.id = p.school_id where w.week = $1 and s.id <> 'other' group by s.id, s.name order by 4 desc nulls last, 3 desc limit 50`, [weekOf(), fewestPlayers, me?.school_id ?? null])).rows;
}
export async function hallWars(school: string, me: Player | null) {
  return (await pool.query<{ name: string; players: number; value: number | null; me: boolean }>(
    `select initcap(lower(trim(p.hall))) "name", count(*)::int players, case when count(*) >= $3 then round(sum(w.score)::numeric / sum(w.games))::int end "value", bool_or(p.id = $4) me
     from app.player_weeks w join app.players p on p.id = w.player_id where w.week = $1 and p.school_id = $2 and p.hall is not null group by 1 order by 3 desc nulls last, 2 desc limit 30`, [weekOf(), school, fewestPlayers, me?.id ?? null])).rows;
}
export async function squadTable(me: Player | null) {
  return (await pool.query<{ name: string; players: number; value: number; me: boolean }>(
    `select s.name, count(*)::int players, round(avg(coalesce(w.xp,0)))::int "value", s.id = $2 me from app.squads s join app.players p on p.squad_id = s.id left join app.player_weeks w on w.player_id = p.id and w.week = $1
     group by s.id, s.name having count(*) >= 3 and sum(coalesce(w.xp,0)) > 0 order by 3 desc limit 50`, [weekOf(), me?.squad_id ?? null])).rows;
}
export const schools = async () => (await pool.query<{ id: string; name: string }>("select id, name from app.schools order by id = 'other', id <> 'unilag', name")).rows;
export const unilagHalls = ["Biobaku Hall", "El-Kanemi Hall", "Eni Njoku Hall", "Fagunwa Hall", "Henry Carr Hall", "Honours Hall", "Jaja Hall", "Kofo Ademola Hall", "Madam Tinubu Hall", "Makama Bida Hall", "Mariere Hall", "Moremi Hall", "Queen Amina Hall", "Sodeinde Hall", "Off campus"];

export async function badgesOf(id: string) { return new Map((await pool.query<{ badge: string; earned_at: Date }>("select badge, earned_at from app.player_badges where player_id = $1", [id])).rows.map((r) => [r.badge, r.earned_at])); }
export type Study = { subject: string; answered: number; correct: number; hard: number; level: number };
export const degreesOf = async (id: string) => (await pool.query<Study>("select subject, answered, correct, hard, level from app.degree_progress where player_id = $1 order by level desc, correct desc", [id])).rows;
export async function calendar(id: string, days = 35) {
  const today = lagosDay(), rows = (await pool.query<{ day: string; frozen: boolean; games: number }>("select day::text, frozen, games from app.player_days where player_id = $1 and day > $2::date - $3::int", [id, today, days])).rows;
  const start = addDays(weekOf(today), -28);
  return Array.from({ length: 35 }, (_, i) => { const day = addDays(start, i), r = rows.find((x) => x.day === day); return { day, state: day > today ? "later" : r?.games ? "played" : r?.frozen ? "frozen" : "missed", today: day === today }; });
}
export async function history(id: string, limit = 30) {
  return (await pool.query<{ code: string; kind: string; topic: string; score: number; correct: number; total: number; place: number | null; field: number | null; xp: number; at: Date }>(
    "select g.code, g.kind, g.topic, gp.score, gp.correct, array_length(g.question_ids,1) total, gp.place, gp.field, gp.xp, gp.finished_at at from app.game_players gp join app.games g on g.id = gp.game_id where gp.player_id = $1 and gp.finished_at is not null and exists (select 1 from app.answers a where a.game_id = g.id and a.player_id = $1) order by gp.finished_at desc limit $2", [id, limit])).rows;
}
export async function stats(id: string) {
  return (await pool.query<{ games: number; answered: number; correct: number; ms: number | null; wins: number }>(
    `select (select count(*)::int from app.game_players where player_id = $1 and finished_at is not null) games, (select count(*)::int from app.game_players where player_id = $1 and place = 1 and field > 1) wins,
     count(*)::int answered, count(*) filter (where correct)::int correct, avg(ms) filter (where correct)::int ms from app.answers where player_id = $1 and pick is not null`, [id])).rows[0];
}
export async function rivals(me: Player) {
  return (await pool.query<{ name: string; club_id: string; xp: number; rating: number; wins: number; losses: number }>(
    `select p.name, p.club_id, p.xp, p.rating, h.wins, h.losses from app.follows f join app.players p on p.id = f.rival_id
     left join lateral (select count(*) filter (where a.place < b.place)::int wins, count(*) filter (where a.place > b.place)::int losses from app.game_players a join app.game_players b on b.game_id = a.game_id where a.player_id = $1 and b.player_id = p.id and a.place is not null and b.place is not null) h on true
     where f.player_id = $1 order by p.xp desc`, [me.id])).rows;
}
/** Players you met in rooms lately, so there is someone to follow. */
export async function recentOpponents(me: Player) {
  return (await pool.query<{ name: string; club_id: string }>(
    `select p.name, p.club_id from (select distinct b.player_id, max(a.joined_at) at from app.game_players a join app.game_players b on b.game_id = a.game_id and b.player_id <> a.player_id join app.games g on g.id = a.game_id and g.kind in ('private','public','showdown')
      where a.player_id = $1 and a.joined_at > now() - interval '14 days' group by 1) x join app.players p on p.id = x.player_id
     where not p.guest and not exists (select 1 from app.follows where player_id = $1 and rival_id = p.id) and not exists (select 1 from app.blocks where (player_id = $1 and blocked_id = p.id) or (player_id = p.id and blocked_id = $1)) order by x.at desc limit 8`, [me.id])).rows;
}
/** The top 100 rated players wear the GOAT tier on top of their rank. */
export async function isGoat(p: Player) {
  if (p.guest || p.rated_games < 10) return false;
  return Number((await pool.query("select count(*) from app.players where not guest and rated_games >= 10 and rating > $1", [p.rating])).rows[0].count) < 100;
}
export const unread = async (id: string) => Number((await pool.query("select count(*) from app.notices where player_id = $1 and read_at is null", [id])).rows[0].count);
export async function resultBySlug(slug: string) {
  return (await pool.query<{ name: string; club: string; kind: string; topic: string; correct: number; total: number; score: number; place: number | null; field: number | null; code: string; pinned: string | null; marks: (boolean | null)[]; hidden: boolean }>(
    `select p.name, p.club_id club, g.kind, g.topic, gp.correct, array_length(g.question_ids,1) total, gp.score, gp.place, gp.field, g.code, p.pinned_degree pinned, (p.under_18 is not false and not p.guest) hidden,
      (select array_agg(case when a.pick is null then null else a.correct end order by a.n) from app.answers a where a.game_id = g.id and a.player_id = p.id) marks
     from app.game_players gp join app.games g on g.id = gp.game_id join app.players p on p.id = gp.player_id where gp.slug = $1 and gp.finished_at is not null`, [slug])).rows[0] ?? null;
}
