import { pool, tx } from "./db";
import { newCode, Refused } from "./game";
import { type Player } from "./players";
import { usernameAllowed } from "./rules";
import { weekOf } from "./time";
export const squadSize = 10;
export type Squad = { id: string; name: string; code: string };
export const squadByCode = async (code: string) => (await pool.query<Squad>("select * from app.squads where code = $1", [code.toUpperCase()])).rows[0] ?? null;
export const squadById = async (id: string) => (await pool.query<Squad>("select * from app.squads where id = $1", [id])).rows[0] ?? null;
export async function squadMembers(id: string) {
  return (await pool.query<{ id: string; name: string; club_id: string; captain: boolean; xp: number }>(
    "select p.id, p.name, p.club_id, p.squad_captain captain, coalesce(w.xp,0)::int xp from app.players p left join app.player_weeks w on w.player_id = p.id and w.week = $2 where p.squad_id = $1 order by 5 desc, p.name", [id, weekOf()])).rows;
}
const needAccount = (p: Player) => { if (p.guest) throw new Refused("Claim your name first, then join a squad.", 403); };
export async function createSquad(p: Player, name: string) {
  needAccount(p);
  if (p.squad_id) throw new Refused("Leave your squad before you start another.");
  if (!/^[A-Za-z0-9 ]{3,20}$/.test(name) || !usernameAllowed(name.replaceAll(" ", ""))) throw new Refused("Use 3 to 20 letters, numbers or spaces, and keep it clean.", 400);
  try {
    return await tx(async (db) => {
      const s = (await db.query<Squad>("insert into app.squads (name, code) values ($1,$2) returning *", [name, newCode(6)])).rows[0];
      await db.query("update app.players set squad_id = $2, squad_captain = true, squad_joined_at = now() where id = $1", [p.id, s.id]);
      return s;
    });
  } catch (e) { if ((e as { constraint?: string }).constraint === "squads_name") throw new Refused("A squad already has that name."); throw e; }
}
export async function joinSquad(p: Player, code: string) {
  needAccount(p);
  await tx(async (db) => {
    const s = (await db.query<Squad>("select * from app.squads where code = $1 for update", [code.toUpperCase()])).rows[0];
    if (!s) throw new Refused("That squad is gone.", 404);
    if (p.squad_id === s.id) return;
    if (p.squad_id) throw new Refused("Leave your squad before you join another.");
    if (Number((await db.query("select count(*) from app.players where squad_id = $1", [s.id])).rows[0].count) >= squadSize) throw new Refused(`This squad is full. The limit is ${squadSize}.`);
    await db.query("update app.players set squad_id = $2, squad_captain = false, squad_joined_at = now() where id = $1", [p.id, s.id]);
  });
}
/** The armband passes to the longest-serving member. An empty squad is removed. */
export async function leaveSquad(p: Player, remove?: string) {
  if (!p.squad_id) return;
  await tx(async (db) => {
    await db.query("select 1 from app.squads where id = $1 for update", [p.squad_id]);
    if (remove && !p.squad_captain) throw new Refused("Only the captain can do that.", 403);
    await db.query(remove ? "update app.players set squad_id = null, squad_captain = false where squad_id = $1 and name = $2 and not squad_captain" : "update app.players set squad_id = null, squad_captain = false where squad_id = $1 and id = $2", [p.squad_id, remove ?? p.id]);
    await db.query("update app.players set squad_captain = true where id = (select id from app.players where squad_id = $1 order by squad_joined_at limit 1) and not exists (select 1 from app.players where squad_id = $1 and squad_captain)", [p.squad_id]);
    await db.query("delete from app.squads s where s.id = $1 and not exists (select 1 from app.players where squad_id = s.id)", [p.squad_id]);
  });
}
