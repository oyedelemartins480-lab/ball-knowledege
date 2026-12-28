import { cookies } from "next/headers";
import { pool } from "./db";
import { site } from "./config";
import { fingerprint, readToken, signToken } from "./tokens";

const secure = site.url.startsWith("https");
export async function startSession(id: string, kind: "session" | "admin" = "session") {
  (await cookies()).set(`bk_${kind}`, signToken(kind, id), { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: kind === "admin" ? 43200 : 365 * 86400 });
}
export const endSession = async () => (await cookies()).delete("bk_session");
export const sessionId = async () => readToken("session", (await cookies()).get("bk_session")?.value);
export const isAdmin = async () => readToken("admin", (await cookies()).get("bk_admin")?.value) === "staff";

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
/** Other websites cannot submit our forms for a visitor. */
export function fromOurSite(req: Request) {
  const origin = req.headers.get("origin");
  return !!origin && (origin === new URL(site.url).origin || origin === new URL(req.url).origin);
}
export const visitor = (req: Request) => fingerprint((req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim());

/** True when there have been too many. Limits per network stay loose: a whole hostel can share one IP. */
export async function tooMany(key: string, limit: number, minutes: number) {
  const r = await pool.query(
    `insert into app.rate_limits (key, window_start) values ($1, to_timestamp(floor(extract(epoch from now()) / ($2::int * 60)) * ($2::int * 60)))
     on conflict (key, window_start) do update set hits = app.rate_limits.hits + 1 returning hits`, [key, minutes]);
  return r.rows[0].hits > limit;
}
