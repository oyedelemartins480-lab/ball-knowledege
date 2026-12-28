import { site } from "@/lib/config";
import { pool } from "@/lib/db";
import { googleOn, redirectUri } from "@/lib/google";
import { isAdmin } from "@/lib/http";
/** What is connected and what is still missing. Shows whether a setting exists, never its value. */
export default async function Page() {
  if (!(await isAdmin())) return null;
  const db = await pool.query("select (select count(*)::int from app.migrations) m, (select count(*)::int from app.questions where status='live' and purpose='game') q, (select count(*)::int from app.questions where status='live' and purpose='signup') s").then((r) => r.rows[0]).catch(() => null);
  const has = (k: string) => !!process.env[k];
  const list: [boolean, string, string, boolean][] = [
    [!!db, "Database", db ? `Connected. ${db.m} updates applied.` : "Not connected. Check DATABASE_URL in Vercel.", true],
    [(db?.q ?? 0) >= 150, "Questions for games", `${db?.q ?? 0} live. Aim for 150 to open and 800 to launch properly.`, true],
    [(db?.s ?? 0) >= 9, "Questions for the front page", `${db?.s ?? 0} live. It needs at least one of each difficulty.`, true],
    [has("BREVO_API_KEY"), "Email", has("BREVO_API_KEY") ? `Sending as ${process.env.EMAIL_FROM || site.contactEmail}.` : "No BREVO_API_KEY, so nobody gets their confirmation link.", true],
    [site.url.startsWith("https://"), "Site address", `Links use ${site.url}. Set SITE_URL if you have your own domain.`, true],
    [has("CRON_SECRET"), "Nightly clean-up", has("CRON_SECRET") ? "Ready. Vercel runs it just after 1am." : "Set CRON_SECRET to any long random text.", true],
    [googleOn(), "Google sign-in", googleOn() ? "On." : `Off, and optional. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, with ${redirectUri} as the redirect address.`, false],
    [has("X_HANDLE"), "X link", has("X_HANDLE") ? `x.com/${process.env.X_HANDLE}` : "Off, and optional. Set X_HANDLE.", false]];
  const left = list.filter(([ok, , , must]) => must && !ok).length;
  return <><h1>{left ? `${left} ${left === 1 ? "thing" : "things"} left` : "Ready to open"}</h1><ul className="rows" style={{ maxWidth: 680, marginTop: 18 }}>{list.map(([ok, name, note, must]) => <li key={name} className="slot"><b>{name}: </b><b className={ok ? "good" : must ? "error" : "muted"} style={{ fontSize: "inherit" }}>{ok ? "done" : must ? "to do" : "optional"}</b><br /><span className="muted" style={{ overflowWrap: "anywhere" }}>{note}</span></li>)}</ul></>;
}
