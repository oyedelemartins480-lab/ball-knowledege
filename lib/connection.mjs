import { supabaseCa } from "./supabase-ca.mjs";
// Any database that isn't on this computer must use an encrypted, verified connection.
// Supabase signs with its own certificate, which we ship. Neon and others need nothing extra.
export function connection() {
  const raw = process.env.DATABASE_URL;
  if (!raw) return {}; // pages that need no data still build
  const url = new URL(raw);
  url.searchParams.delete("sslmode"); // otherwise it overrides the setting below
  if (["localhost", "127.0.0.1"].includes(url.hostname)) return { connectionString: url.href };
  const ca = process.env.DATABASE_CA?.replaceAll("\\n", "\n") || (/\.supabase\.(com|co)$/.test(url.hostname) ? supabaseCa : undefined);
  return { connectionString: url.href, ssl: { rejectUnauthorized: true, ...(ca && { ca }) } };
}
