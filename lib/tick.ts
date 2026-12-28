import { pool } from "./db";
import { sweepRooms } from "./game";
import { tooMany } from "./http";
import { flushOutbox } from "./outbox";
import { sendReminders } from "./push";
// Free hosting runs a timer only once a day. So whenever somebody plays, that visit also does a
// little housekeeping, at most once a minute. A quiet hour has nothing to clean up anyway.
export async function tick() {
  try {
    if (await tooMany("tick", 1, 1)) return;
    await sweepRooms();
    await sendReminders();
    await flushOutbox(10);
  } catch (e) { console.error("tick failed", e); }
}
/** Once a night. */
export async function nightly() {
  await pool.query("delete from app.rate_limits where window_start < now() - interval '32 days'");
  await pool.query("delete from app.accounts where confirmed_at is null and hold_expires_at < now() - interval '7 days'");
  // Our privacy policy promises this: accounts nobody has used for two years are deleted.
  await pool.query("delete from app.accounts a using app.players p where p.id = a.id and p.seen_at < now() - interval '24 months'");
  await pool.query("delete from app.players p where not p.guest and p.seen_at < now() - interval '24 months' and not exists (select 1 from app.accounts a where a.id = p.id)");
  // Guests who never came back.
  await pool.query("delete from app.players where guest and seen_at < now() - interval '90 days'");
  await pool.query("delete from app.notices where created_at < now() - interval '60 days'");
  // How often each question is answered correctly, counted from real answers.
  await pool.query(`update app.questions q set times_shown = s.shown, times_correct = s.correct from (select question_id, count(*)::int shown, count(*) filter (where correct)::int correct from app.answers group by 1) s
    where s.question_id = q.id and q.purpose = 'game' and (q.times_shown, q.times_correct) is distinct from (s.shown, s.correct)`);
  // A "hard" question most people get right moves down, and an "easy" one most people miss moves up.
  await pool.query(`update app.questions set difficulty = case when difficulty > 1 and times_correct > times_shown * (case difficulty when 3 then 0.6 else 0.8 end) then difficulty - 1 when difficulty < 3 and times_correct < times_shown * (case difficulty when 1 then 0.5 else 0.3 end) then difficulty + 1 else difficulty end
    where purpose = 'game' and status = 'live' and times_shown >= 50`);
}
