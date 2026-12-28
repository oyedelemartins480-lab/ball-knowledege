import { cache } from "react";
import { randomInt } from "node:crypto";
import type pg from "pg";
import { pool, tx } from "./db";
import { sessionId, startSession } from "./http";
import type { Entry } from "./waitlist";
import { raceMinimum } from "./config";

export type Player = {
  id: string; name: string; guest: boolean; club_id: string; school_id: string | null; hall: string | null; under_18: boolean | null; show_name: boolean;
  xp: number; rating: number; rated_games: number; streak: number; longest_streak: number; last_day: string | null; freezes: number;
  pinned_degree: string | null; squad_id: string | null; squad_captain: boolean; reminders: boolean; reminder_hour: number;
  suspended_until: Date | null; suspended_why: string | null; created_at: Date;
};
// The date comes back as text so it never shifts between time zones.
export const playerColumns = "p.*, p.last_day::text last_day";
type Db = pg.Pool | pg.PoolClient;

export async function playerById(id: string, db: Db = pool) {
  return (await db.query<Player>(`select ${playerColumns} from app.players p where id = $1`, [id])).rows[0] ?? null;
}
export async function playerByName(name: string) {
  return (await pool.query<Player>(`select ${playerColumns} from app.players p where lower(name) = lower($1) and not guest`, [name])).rows[0] ?? null;
}

/** Who is playing in this browser, signed in or not. */
export const getPlayer = cache(async (): Promise<Player | null> => {
  const id = await sessionId();
  if (!id) return null;
  const p = await playerById(id);
  if (p) return p;
  const entry = (await pool.query<Entry>("select * from app.accounts where id = $1 and confirmed_at is not null", [id])).rows[0];
  if (!entry) return null;
  await tx((db) => openPlayer(db, entry));
  return playerById(id);
});
/** For game actions: a first-time visitor becomes a guest without filling anything in. */
export async function ensurePlayer(): Promise<Player> {
  const known = await getPlayer();
  if (known) return known;
  const p = (await pool.query<Player>("insert into app.players (name) values ($1) returning *", [`Guest ${randomInt(1000, 10000)}`])).rows[0];
  await startSession(p.id);
  return p;
}
export const suspended = (p: Player) => !!p.suspended_until && p.suspended_until > new Date();

/**
 * Turns a confirmed account into a player. Anything they earned as a guest moves over.
 * The guest row takes the account's id, so the old guest cookie stops working: someone who
 * started a sign-up with your email can never end up inside your account.
 */
export async function openPlayer(db: pg.PoolClient, e: Entry & { guest_id?: string | null }) {
  if ((await db.query("select 1 from app.players where id = $1", [e.id])).rowCount) return;
  const moved = e.guest_id
    ? await db.query("update app.players set id = $1, name = $2, club_id = $3, guest = false where id = $4 and guest", [e.id, e.username, e.club_id, e.guest_id]) : null;
  if (!moved?.rowCount) await db.query("insert into app.players (id, name, club_id, guest) values ($1,$2,$3,false) on conflict do nothing", [e.id, e.username, e.club_id]);
  const open = (await db.query("select value from app.settings where key = 'open'")).rows[0]?.value === "yes";
  if (!open) await giveBadge(db, e.id, "founding-fan");
  const friends = Number((await db.query("select count(*) from app.accounts where referred_by = $1 and confirmed_at is not null", [e.id])).rows[0].count);
  if (friends >= 3) await giveBadge(db, e.id, "recruiter");
}
export async function giveBadge(db: Db, playerId: string, badge: string) {
  return (await db.query("insert into app.player_badges (player_id, badge) select id, $2 from app.players where id = $1 on conflict do nothing", [playerId, badge])).rowCount === 1;
}
export const notify = (db: Db, playerId: string, text: string, href: string) =>
  db.query("insert into app.notices (player_id, text, href) select id, $2, $3 from app.players where id = $1", [playerId, text, href]);

/** What strangers may see. Under-18s, and anyone who hasn't told us their age, stay hidden on public tables. */
export const publicName = "case when p.show_name and p.under_18 is false then p.name else 'Hidden player' end";
export const minimumFans = Math.min(3, raceMinimum);
