import { NewRoom } from "./NewRoom";
import { categories, clubTopics } from "@/lib/topics";
import { pool } from "@/lib/db";
export const metadata = { title: "New private room" };
export default async function Page() {
  const n = (await pool.query("select category, club_id, count(*)::int n from app.questions where status = 'live' and purpose = 'game' group by 1, 2")).rows;
  const ready = [...categories, ...clubTopics].filter((t) => n.filter((r) => (t.id.startsWith("club-") ? r.club_id === t.id.slice(5) : r.category === t.id)).reduce((a, r) => a + r.n, 0) >= 10);
  return <main><section className="wrap pagehead"><h1>Your room, your rules.</h1></section><div className="white sheetup"><div className="narrow page"><NewRoom topics={[{ id: "mixed", name: "Mixed questions" }, ...ready.map((t) => ({ id: t.id, name: t.name }))]} /></div></div></main>;
}
