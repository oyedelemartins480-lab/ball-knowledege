import type pg from "pg";
import { pool, tx } from "./db";
import { holdHours, raceMinimum } from "./config";
import { clubs, clubById } from "./clubs";
import { emailKey, usernameAllowed, usernamePattern } from "./rules";
import { queue } from "./outbox";
import { giveBadge, notify, openPlayer } from "./players";

export type Entry = {
  id: string; email: string; username: string; club_id: string; other_club: string | null;
  referred_by: string | null; confirmed_at: Date | null; beta_requested: boolean;
  wants_launch: boolean; wants_cup: boolean; wants_friends: boolean; guest_id: string | null; beta_invited: boolean;
};
type Signup = { username: string; email: string; club: string; otherClub?: string; ref?: string; source?: string; guestId?: string | null };
export type SignupResult = "check-email" | "name-taken";

const isClash = (e: unknown, index: string) => (e as { code?: string; constraint?: string }).code === "23505" && (e as { constraint?: string }).constraint === index;

export async function usernameFree(name: string) {
  if (!usernamePattern.test(name) || !usernameAllowed(name)) return false;
  const r = await pool.query("select 1 from app.accounts where lower(username) = lower($1) and (confirmed_at is not null or hold_expires_at > now())", [name]);
  return r.rowCount === 0;
}

export async function signUp(s: Signup, email = true): Promise<SignupResult> {
  if (!usernameAllowed(s.username)) return "name-taken";
  const key = emailKey(s.email);
  try {
    return await tx<SignupResult>(async (db) => {
      // A name somebody never confirmed goes back in the pot.
      await db.query("delete from app.accounts where confirmed_at is null and hold_expires_at <= now() and (lower(username) = lower($1) or email_key = $2)", [s.username, key]);
      const old = (await db.query<Entry>("select * from app.accounts where email_key = $1 for update", [key])).rows[0];
      if (old?.confirmed_at) {
        // Same answer on screen as a new sign-up, so nobody can test who is on the list.
        await queue(db, old, "already-on-list", { priority: 1, dedupe: `already:${old.id}:${hourStamp()}` });
        return "check-email";
      }
      const otherClub = s.club === "other" ? s.otherClub || null : null;
      const ref = s.ref ? (await db.query("select id from app.accounts where lower(username) = lower($1) and confirmed_at is not null", [s.ref])).rows[0]?.id ?? null : null;
      const row = old
        ? await db.query<Entry>(
            `update app.accounts set email=$2, username=$3, club_id=$4, other_club=$5, referred_by=coalesce($6, referred_by), guest_id=$8,
             hold_expires_at = now() + make_interval(hours => $7) where id=$1 returning *`,
            [old.id, s.email, s.username, s.club, otherClub, ref, holdHours, s.guestId ?? null])
        : await db.query<Entry>(
            `insert into app.accounts (email, email_key, username, club_id, other_club, referred_by, source, hold_expires_at, guest_id)
             values ($1,$2,$3,$4,$5,$6,$7, now() + make_interval(hours => $8), $9) returning *`,
            [s.email, key, s.username, s.club, otherClub, ref, s.source ?? null, holdHours, s.guestId ?? null]);
      if (email) await queue(db, row.rows[0], "confirm", { priority: 1 });
      return "check-email";
    });
  } catch (e) {
    if (isClash(e, "accounts_username_key")) return "name-taken"; // two people, same name, same second
    if (isClash(e, "accounts_email_key_key")) return "check-email"; // a double tap on the button
    throw e;
  }
}

export async function confirm(id: string): Promise<Entry | null> {
  return tx(async (db) => {
    const entry = await lock(db, id);
    if (!entry) return null;
    if (entry.confirmed_at) return entry; // tapping the link twice is fine
    const done = (await db.query<Entry>("update app.accounts set confirmed_at = now() where id = $1 returning *", [id])).rows[0];
    await openPlayer(db, done);
    await queue(db, done, "name-held", { priority: 6, dedupe: `held:${id}` });
    if (done.referred_by) {
      const friend = await lock(db, done.referred_by); // so two friends confirming together are counted properly
      if (friend?.confirmed_at) {
        await notify(db, friend.id, `${done.username} joined from your link.`, "/me/invite");
        if ((await friendCount(db, friend.id)) >= 3) await giveBadge(db, friend.id, "recruiter");
      }
      if (friend?.confirmed_at && friend.wants_friends) {
        const n = await friendCount(db, friend.id);
        if (n === 1) await queue(db, friend, "friend-joined", { priority: 7, dedupe: `friend1:${friend.id}`, payload: { friend: done.username, friendClub: done.club_id } });
        if (n === 3) {
          const three = (await db.query<{ username: string; club_id: string }>("select username, club_id from app.accounts where referred_by = $1 and confirmed_at is not null order by confirmed_at limit 3", [friend.id])).rows;
          await queue(db, friend, "recruiter-badge", { priority: 7, dedupe: `friend3:${friend.id}`, payload: { friends: three.map((f) => `${f.username}:${f.club_id}`).join(",") } });
        }
      }
    }
    return done;
  });
}
const lock = async (db: pg.PoolClient, id: string) => (await db.query<Entry>("select * from app.accounts where id = $1 for update", [id])).rows[0];
const friendCount = async (db: pg.Pool | pg.PoolClient, id: string) =>
  Number((await db.query("select count(*) from app.accounts where referred_by = $1 and confirmed_at is not null", [id])).rows[0].count);

export async function getEntry(id: string | null) {
  return id ? (await pool.query<Entry>("select * from app.accounts where id = $1", [id])).rows[0] ?? null : null;
}
export async function publicEntry(username: string) {
  if (!usernamePattern.test(username)) return null;
  return (await pool.query<{ username: string; club_id: string }>("select username, club_id from app.accounts where lower(username) = lower($1) and confirmed_at is not null", [username])).rows[0] ?? null;
}
export async function friendsOf(id: string) {
  return (await pool.query<{ username: string; club_id: string }>("select username, club_id from app.accounts where referred_by = $1 and confirmed_at is not null order by confirmed_at limit 50", [id])).rows;
}
export async function sendLoginLink(email: string) {
  await tx(async (db) => {
    const e = (await db.query<Entry>("select * from app.accounts where email_key = $1", [emailKey(email)])).rows[0];
    if (e) await queue(db, e, e.confirmed_at ? "already-on-list" : "confirm", { priority: 1, dedupe: `login:${e.id}:${hourStamp()}` });
  });
}
export async function savePreferences(id: string, p: { launch: boolean; cup: boolean; friends: boolean }) {
  return (await pool.query("update app.accounts set wants_launch=$2, wants_cup=$3, wants_friends=$4 where id=$1", [id, p.launch, p.cup, p.friends])).rowCount === 1;
}
export async function requestBeta(id: string) {
  await pool.query("update app.accounts set beta_requested = true where id = $1 and confirmed_at is not null", [id]);
}
export async function deleteEntry(id: string) {
  await tx(async (db) => {
    const e = await lock(db, id);
    if (!e) { await db.query("delete from app.players where id = $1 and guest", [id]); return; }
    await db.query("delete from app.accounts where id = $1", [id]); // takes their queued emails with it
    await db.query("delete from app.players where id = $1", [id]); // and every game, badge and degree
    await queue(db, { ...e, id: null }, "deleted", { priority: 2 });
  });
}

export async function race() {
  const counts = new Map((await pool.query("select club_id, count(*)::int n from app.accounts where confirmed_at is not null group by club_id")).rows.map((r) => [r.club_id as string, r.n as number]));
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const rows = clubs.map((c) => ({ club: c, count: counts.get(c.id) ?? 0 }));
  const open = total >= raceMinimum;
  if (open) rows.sort((a, b) => b.count - a.count); // ties keep the normal club order
  return { open, total, rows };
}
export async function clubStanding(clubId: string) {
  const r = await race();
  const i = r.rows.findIndex((x) => x.club.id === clubId);
  const above = r.rows[i - 1];
  return { ...r, club: clubById(clubId), place: i + 1, above: above?.club, needed: above ? above.count - r.rows[i].count + 1 : 0 };
}
const hourStamp = () => new Date().toISOString().slice(0, 13);

export const entryByEmail = async (email: string) => (await pool.query<Entry>("select * from app.accounts where email_key = $1 and (confirmed_at is not null or hold_expires_at > now())", [emailKey(email)])).rows[0] ?? null;
/** Google has proved the email, so there is no confirmation link. Returns null when the name is taken. */
export async function claimWithGoogle(s: Signup) {
  if (!usernameAllowed(s.username)) return null;
  const r = await signUp(s, false);
  if (r === "name-taken") return null;
  const e = await entryByEmail(s.email);
  return e ? (await confirm(e.id))?.id ?? null : null;
}
