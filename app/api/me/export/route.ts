import { pool } from "@/lib/db";
import { json, sessionId, tooMany } from "@/lib/http";
/** Everything we hold about the person asking, as one file. */
export async function GET() {
  const id = await sessionId();
  if (!id) return json({ error: "Sign in first." }, 401);
  if (await tooMany(`export:${id}`, 5, 60)) return json({ error: "Try again in an hour." }, 429);
  const q = async (sql: string) => (await pool.query(sql, [id])).rows;
  const [account, player, games, answers, days, degrees, badges, following, notices, messages, shares] = await Promise.all([
    q("select email, username, club_id, other_club, created_at, confirmed_at, wants_launch, wants_cup, wants_friends from app.accounts where id = $1"), q("select * from app.players where id = $1"),
    q("select g.code, g.kind, g.topic, gp.score, gp.correct, gp.place, gp.xp, gp.joined_at, gp.finished_at from app.game_players gp join app.games g on g.id = gp.game_id where gp.player_id = $1 order by gp.joined_at"),
    q("select q.text question, a.correct, a.ms, a.points, a.answered_at from app.answers a join app.questions q on q.id = a.question_id where a.player_id = $1 and a.answered_at is not null order by a.answered_at"),
    q("select day::text, games, xp, frozen from app.player_days where player_id = $1 order by day"), q("select subject, answered, correct, hard, level from app.degree_progress where player_id = $1"), q("select badge, earned_at from app.player_badges where player_id = $1"),
    q("select p.name from app.follows f join app.players p on p.id = f.rival_id where f.player_id = $1"), q("select text, created_at from app.notices where player_id = $1 order by id"), q("select kind, body, contact, created_at from app.messages where player_id = $1"), q("select kind, created_at from app.shares where player_id = $1")]);
  return new Response(JSON.stringify({ made_at: new Date(), account: account[0] ?? null, player: player[0] ?? null, games, answers, days, degrees, badges, following, notices, messages, shares }, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="my-ball-knowledge.json"', "Cache-Control": "no-store" } });
}
