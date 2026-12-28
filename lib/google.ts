import { site } from "./config";
// Google sign-in. It switches itself on when both values are set.
export const googleOn = () => !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;
export const redirectUri = `${site.url}/api/google/callback`;
export const authUrl = (state: string) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code", scope: "openid email", state, prompt: "select_account" })}`;
/** Swaps the code for the person's email. The reply comes straight from Google over TLS, so its token needs no extra signature check. */
export async function googleEmail(code: string): Promise<string | null> {
  const r = await fetch(process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token", { method: "POST", signal: AbortSignal.timeout(8000), body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: redirectUri, grant_type: "authorization_code" }) });
  if (!r.ok) { console.error("google refused the code", r.status); return null; }
  const { id_token } = await r.json();
  const c = JSON.parse(Buffer.from(String(id_token).split(".")[1] ?? "", "base64url").toString() || "{}");
  const good = c.aud === process.env.GOOGLE_CLIENT_ID && ["accounts.google.com", "https://accounts.google.com"].includes(c.iss) && c.exp * 1000 > Date.now() && c.email_verified === true;
  return good ? String(c.email) : null;
}
