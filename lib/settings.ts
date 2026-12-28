import { cache } from "react";
import { pool } from "./db";
import { getEntry } from "./waitlist";
import { isAdmin, sessionId } from "./http";
/** "open" lets everyone play. "paused" shows the maintenance page. Both are switches in /admin. */
export const settings = cache(async () => {
  try {
    const s = new Map((await pool.query<{ key: string; value: string }>("select key, value from app.settings")).rows.map((r) => [r.key, r.value]));
    return { open: s.get("open") === "yes", paused: s.get("paused") === "yes" };
  } catch { return { open: false, paused: false }; } // before the database is connected, only the landing page shows
});
/** Before we open: staff and invited testers can play. Everyone else sees the waitlist. */
export const canPlay = cache(async () => {
  const s = await settings();
  if (await isAdmin()) return true;
  if (s.paused) return false;
  if (s.open) return true;
  const e = await getEntry(await sessionId()) as { beta_invited?: boolean; confirmed_at: Date | null } | null;
  return !!e?.confirmed_at && !!e.beta_invited;
});
