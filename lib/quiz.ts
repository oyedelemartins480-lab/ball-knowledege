import { randomInt } from "node:crypto";
import { pool } from "./db";
import { readToken, signToken } from "./tokens";

// Three questions: easy, medium, hard. The answers stay here. The page gets a
// signed note of which questions it was given and the order of the options.
type Row = { id: string; text: string; options: string[]; correct_option: number; difficulty: number };
export type QuizQuestion = { id: string; q: string; options: string[] };

function shuffled() {
  const o = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) { const j = randomInt(i + 1); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}
export async function newQuiz(seen: string[]): Promise<{ token: string; questions: QuizQuestion[] } | null> {
  // One of each difficulty. Unseen questions first; once someone has seen them all, any will do.
  const rows = (await pool.query<Row>(
    `select distinct on (difficulty) id, text, options, correct_option, difficulty from app.questions
     where status = 'live' and purpose = 'signup' and (review_by is null or review_by > current_date)
     order by difficulty, (id = any($1::uuid[])), random()`, [seen])).rows;
  if (rows.length < 3) return null;
  const orders = rows.map(shuffled);
  return {
    token: signToken("quiz", rows.map((r, i) => `${r.id}~${orders[i].join("")}`).join("~")),
    questions: rows.map((r, i) => ({ id: r.id, q: r.text, options: orders[i].map((n) => r.options[n]) })),
  };
}
/** Returns where the right answer sits on this player's screen. A null pick means time ran out. */
export async function checkAnswer(token: string, n: number, pick: number | null) {
  const parts = readToken("quiz", token)?.split("~");
  const id = parts?.[n * 2], order = parts?.[n * 2 + 1];
  if (!id || !order) return null;
  const row = (await pool.query<{ correct_option: number; fact: string | null }>("select correct_option, fact from app.questions where id = $1", [id])).rows[0];
  if (!row) return null;
  const answer = order.indexOf(String(row.correct_option - 1));
  await pool.query("update app.questions set times_shown = times_shown + 1, times_correct = times_correct + $2 where id = $1", [id, pick === answer ? 1 : 0]);
  return { answer, fact: row.fact };
}
