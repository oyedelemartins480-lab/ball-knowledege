import { createHmac, timingSafeEqual } from "node:crypto";
// Links carry a signed token instead of a stored one, so a leaked database
// gives nobody a working link. The kind is signed too: an unsubscribe link
// can never be used to sign in.
export type Kind = "confirm" | "login" | "email" | "session" | "admin" | "quiz" | "google" | "oauth";
const minutes: Record<Kind, number> = { confirm: 48 * 60, login: 60, email: 400 * 24 * 60, session: 365 * 24 * 60, admin: 12 * 60, quiz: 60, google: 30, oauth: 15 };

function secret() {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 32) throw new Error("APP_SECRET must be set to at least 32 characters");
  return s;
}
const mac = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

export function signToken(kind: Kind, id: string, now = Date.now()) {
  const body = `${kind}.${id}.${Math.floor(now / 1000) + minutes[kind] * 60}`;
  return `${Buffer.from(body).toString("base64url")}.${mac(body)}`;
}
export function readToken(kind: Kind, token: string | null | undefined, now = Date.now()): string | null {
  const [data, sig, extra] = (token ?? "").split(".");
  if (!data || !sig || extra !== undefined) return null;
  const body = Buffer.from(data, "base64url").toString();
  if (!same(sig, mac(body))) return null;
  const [k, id, exp] = body.split(".");
  return k === kind && Number(exp) * 1000 > now ? id : null;
}
export function same(a: string, b: string) {
  const x = createHmac("sha256", "compare").update(a).digest();
  const y = createHmac("sha256", "compare").update(b).digest();
  return timingSafeEqual(x, y);
}
/** Stops anyone making pictures on our address with words we did not choose. */
export const signPath = (path: string) => mac("path:" + path).slice(0, 22);
/** For rate limits: we count visitors without keeping their IP address. */
export const fingerprint = (value: string) => mac("ip:" + value).slice(0, 22);
