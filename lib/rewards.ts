import type pg from "pg";
import { pool, tx } from "./db";
import { giveBadge, notify, playerById, type Player } from "./players";
import { degreeLevel, isRoom, type Kind, nextStreak, streakMilestones, tierOf, xpFor } from "./score";
import { degreeTitle } from "./topics";
import { badgeById } from "./badges";
import { addDays, lagosDay, lagosHour, weekOf } from "./time";

export type Summary = {
  xp: number; before?: number; after?: number; rankUp?: string | null; badges?: string[]; degrees?: { level: number; subject: string; title: string }[];
  streak?: number; streakEvent?: "same" | "started" | "grew" | "saved" | "lost"; milestone?: number | null; rating?: number | null; ratingChange?: number | null; dropped?: boolean;
};
type Paying = { kind: Kind; status: string; event_id: string | null; day: string; at: Date; score: number; correct: number; place: number | null; field: number | null; half_place: number | null; rating_change: number | null; settled_at: Date | null; summary: Summary | null };

/** Pays one player for one finished game, exactly once, however many times it is asked. */
export async function settle(gameId: string, playerId: string): Promise<Summary> {
  return tx(async (db) => {
    // The player's row first, always: two games settling at once then queue up and can't deadlock.
    await db.query("select 1 from app.players where id = $1 for update", [playerId]);
    const g = (await db.query<Paying>(
      `select g.kind, g.status, g.event_id, (gp.finished_at at time zone 'Africa/Lagos')::date::text as day, gp.finished_at at, gp.score, gp.correct, gp.place, gp.field, gp.half_place, gp.rating_change, gp.settled_at, gp.summary
       from app.game_players gp join app.games g on g.id = gp.game_id where gp.game_id = $1 and gp.player_id = $2 for update of gp`, [gameId, playerId])).rows[0];
    if (!g || !g.at) return { xp: 0 };
    if (g.settled_at) return g.summary ?? { xp: 0 };
    const p = (await playerById(playerId, db))!;
    const answers = (await db.query<{ n: number; correct: boolean; ms: number | null; difficulty: number; category: string; club_id: string | null; pick: number | null }>(
      "select a.n, a.correct, a.ms, a.pick, q.difficulty, q.category, q.club_id from app.answers a join app.questions q on q.id = a.question_id where a.game_id = $1 and a.player_id = $2 order by a.n", [gameId, playerId])).rows;
    const answered = answers.filter((a) => a.pick !== null).length;

    const today = (await db.query("select solo_xp, games, xp from app.player_days where player_id = $1 and day = $2", [playerId, g.day])).rows[0];
    const xp = xpFor({ kind: g.kind, score: g.score, answered, place: g.place ?? 0, field: g.field ?? 0, soloToday: today?.solo_xp ?? 0 });

    // A game with no answers at all is not a day played.
    const s = answered ? nextStreak({ streak: p.streak, longest: p.longest_streak, last: p.last_day, freezes: p.freezes }, g.day) : { streak: p.streak, longest: p.longest_streak, last: p.last_day, freezes: p.freezes, event: "same" as const, frozenDay: undefined };
    await db.query("update app.players set xp = xp + $2, streak = $3, longest_streak = $4, last_day = $5, freezes = $6, seen_at = now() where id = $1", [playerId, xp, s.streak, s.longest, s.last, s.freezes]);
    if (s.frozenDay) await db.query("insert into app.player_days (player_id, day, frozen) values ($1,$2,true) on conflict do nothing", [playerId, s.frozenDay]);
    if (answered) {
      await db.query(`insert into app.player_days (player_id, day, games, xp, solo_xp) values ($1,$2,1,$3,$4)
        on conflict (player_id, day) do update set games = app.player_days.games + 1, xp = app.player_days.xp + excluded.xp, solo_xp = app.player_days.solo_xp + excluded.solo_xp`, [playerId, g.day, xp, g.kind === "solo" ? xp : 0]);
      await db.query(`insert into app.player_weeks (player_id, week, games, xp, score) values ($1,$2,1,$3,$4)
        on conflict (player_id, week) do update set games = app.player_weeks.games + 1, xp = app.player_weeks.xp + excluded.xp, score = app.player_weeks.score + excluded.score`, [playerId, weekOf(g.day), xp, answers.length ? Math.round(g.score / answers.length) : 0]);
    }

    const degrees = await study(db, playerId, answers.filter((a) => a.pick !== null));
    const won: string[] = [], give = async (id: string, earned: boolean) => { if (earned && (await giveBadge(db, playerId, id))) won.push(id); };
    let run = 0, best = 0;
    for (const a of answers) { run = a.correct ? run + 1 : 0; best = Math.max(best, run); }
    const room = isRoom(g.kind), first = g.place === 1, field = g.field ?? 0;
    await give("first-whistle", answered > 0);
    await give("hat-trick", best >= 3);
    await give("perfect-10", room && g.correct === 10);
    await give("clean-sheet", g.kind === "daily" && g.correct === 5);
    await give("speed-merchant", answers.some((a) => a.correct && a.ms! < 2000));
    await give("last-gasp", answers.some((a) => a.correct && a.ms! >= 14000));
    await give("match-winner", room && first && field >= 4);
    await give("comeback-kid", room && first && field >= 4 && (g.half_place ?? 0) > field / 2);
    await give("night-owl", room && first && field >= 2 && lagosHour(g.at) < 4);
    await give("cup-player", !!g.event_id);
    await give("week-warrior", s.streak >= 7); await give("month-machine", s.streak >= 30); await give("century", s.streak >= 100);
    await give("graduate", degrees.some((d) => d.level >= 2));

    const before = p.xp, after = before + xp, rankUp = tierOf(after).id !== tierOf(before).id ? tierOf(after).name : null;
    if (!p.guest && xp) {
      await db.query(`insert into app.notices (player_id, text, href) select f.player_id, $2, $3 from app.follows f join app.players p on p.id = f.player_id where f.rival_id = $1 and p.xp between $4 and $5`,
        [playerId, `${p.name} just went past you.`, `/u/${p.name.toLowerCase()}`, before, after - 1]);
    }
    if (rankUp) await notify(db, playerId, `You're now ${rankUp}.`, "/me/rank");
    for (const b of won) await notify(db, playerId, `You earned the ${badgeById(b)!.name} badge.`, "/me/badges");
    for (const d of degrees) await notify(db, playerId, `You earned your ${d.title}.`, "/me/degrees");
    const summary: Summary = { xp, before, after, rankUp, badges: won, degrees, streak: s.streak, streakEvent: s.event, milestone: ["grew", "saved"].includes(s.event) && streakMilestones.includes(s.streak) ? s.streak : null, rating: g.rating_change === null ? null : p.rating, ratingChange: g.rating_change };
    await db.query("update app.game_players set settled_at = now(), xp = $3, summary = $4 where game_id = $1 and player_id = $2", [gameId, playerId, xp, summary]);
    return summary;
  });
}
/** Every answer counts towards its category, and towards a club if the question is about one. */
async function study(db: pg.PoolClient, playerId: string, answers: { correct: boolean; difficulty: number; category: string; club_id: string | null }[]) {
  const by = new Map<string, { answered: number; correct: number; hard: number }>();
  for (const a of answers) for (const subject of [a.category, ...(a.club_id && a.club_id !== "other" ? [`club-${a.club_id}`] : [])]) {
    const t = by.get(subject) ?? { answered: 0, correct: 0, hard: 0 };
    t.answered++; if (a.correct) { t.correct++; if (a.difficulty === 3) t.hard++; }
    by.set(subject, t);
  }
  const earned: { level: number; subject: string; title: string }[] = [];
  for (const [subject, t] of by) {
    const r = (await db.query(`insert into app.degree_progress (player_id, subject, answered, correct, hard) values ($1,$2,$3,$4,$5)
      on conflict (player_id, subject) do update set answered = app.degree_progress.answered + excluded.answered, correct = app.degree_progress.correct + excluded.correct, hard = app.degree_progress.hard + excluded.hard returning *`, [playerId, subject, t.answered, t.correct, t.hard])).rows[0];
    const level = degreeLevel(r);
    if (level > r.level) { // a degree is never taken back, even if accuracy drops later
      await db.query("update app.degree_progress set level = $3, awarded_at = now() where player_id = $1 and subject = $2", [playerId, subject, level]);
      await db.query("update app.players set pinned_degree = $2 where id = $1 and (pinned_degree is null or split_part(pinned_degree, ':', 2) = $3)", [playerId, `${level}:${subject}`, subject]);
      earned.push({ level, subject, title: degreeTitle(level, subject) });
    }
  }
  return earned;
}
/** Games that ended while this player's phone was off. */
export async function settleWaiting(p: Player) {
  const rows = (await pool.query("select game_id from app.game_players where player_id = $1 and finished_at is not null and settled_at is null order by finished_at limit 10", [p.id])).rows;
  for (const r of rows) await settle(r.game_id, p.id);
  return rows.length;
}

// ---------------------------------------------------------------- weekly leagues: 30 players, seven go up, seven go down
export const leagueNames = ["Division Three", "Division Two", "Division One", "Premier Division"], leagueSize = 30, moves = 7;
/** Called on the first visit after playing. Last week's finish decides this week's division. */
export async function myLeague(p: Player) {
  const week = weekOf();
  const mine = (await pool.query("select league_id from app.player_weeks where player_id = $1 and week = $2", [p.id, week])).rows[0];
  if (!mine || p.guest) return null; // play a game this week to enter
  if (!mine.league_id) await tx(async (db) => {
    await db.query("select pg_advisory_xact_lock(hashtext('bk leagues'))");
    const prev = (await db.query("select l.id, l.division from app.player_weeks w join app.leagues l on l.id = w.league_id where w.player_id = $1 and w.week < $2 order by w.week desc limit 1", [p.id, week])).rows[0];
    let division = prev?.division ?? 0;
    if (prev) {
      const t = (await db.query("select place, field from (select player_id, rank() over (order by xp desc)::int place, count(*) over ()::int field from app.player_weeks where league_id = $1) x where player_id = $2", [prev.id, p.id])).rows[0];
      if (t.place <= Math.min(moves, Math.ceil(t.field / 3))) division++; else if (t.field > 2 * moves && t.place > t.field - moves) division--;
      division = Math.max(0, Math.min(leagueNames.length - 1, division));
    }
    const room = (await db.query("select l.id from app.leagues l where l.week = $1 and l.division = $2 and (select count(*) from app.player_weeks w where w.league_id = l.id) < $3 limit 1", [week, division, leagueSize])).rows[0]
      ?? (await db.query("insert into app.leagues (week, division) values ($1,$2) returning id", [week, division])).rows[0];
    await db.query("update app.player_weeks set league_id = $3 where player_id = $1 and week = $2 and league_id is null", [p.id, week, room.id]);
  });
  const rows = (await pool.query("select p.name, p.club_id club, w.xp, w.player_id = $1 me, l.division, rank() over (order by w.xp desc)::int place from app.player_weeks w join app.players p on p.id = w.player_id join app.leagues l on l.id = w.league_id where w.league_id = (select league_id from app.player_weeks where player_id = $1 and week = $2) order by w.xp desc, p.name", [p.id, week])).rows as { name: string; club: string; xp: number; me: boolean; division: number; place: number }[];
  return { division: rows[0].division, rows };
}
/** Runs every Monday night: rewards for finishing last week in the top ten of your club or school. */
export async function weeklyBadges() {
  const last = addDays(weekOf(lagosDay()), -7);
  for (const [badge, column] of [["club-captain", "club_id"], ["campus-champion", "school_id"]] as const)
    await pool.query(`insert into app.player_badges (player_id, badge) select player_id, $2 from (
        select w.player_id, rank() over (partition by p.${column} order by w.xp desc) place, count(*) over (partition by p.${column}) field
        from app.player_weeks w join app.players p on p.id = w.player_id where w.week = $1 and not p.guest and p.${column} is not null and p.${column} <> 'other') x
      where place <= 10 and field >= 20 on conflict do nothing`, [last, badge]);
}
