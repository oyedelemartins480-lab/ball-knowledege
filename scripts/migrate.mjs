// Applies db/*.sql in order, once each.
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import { connection } from "../lib/connection.mjs";
const url = process.env.DATABASE_URL;
// The build runs this too, so a deploy updates the database by itself. Without a database there is nothing to do.
if (!url) { const skip = process.argv.includes("--if-set"); console[skip ? "log" : "error"](skip ? "No DATABASE_URL, so the database step was skipped." : "Set DATABASE_URL first."); process.exit(skip ? 0 : 1); }
const db = new pg.Client(connection());
await db.connect();
await db.query("begin"); // the pooler gives us one connection for the length of a transaction, which is what the lock needs
await db.query("select pg_advisory_xact_lock(4815162342)"); // two deploys at once take turns
await db.query("create schema if not exists app");
await db.query("create table if not exists app.migrations (name text primary key, applied_at timestamptz not null default now())");
await db.query("alter table app.migrations enable row level security");
const done = new Set((await db.query("select name from app.migrations")).rows.map((r) => r.name));
for (const name of (await readdir("db")).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(name)) continue;
  try {
    await db.query(await readFile(`db/${name}`, "utf8"));
    await db.query("insert into app.migrations (name) values ($1)", [name]);
    console.log("applied", name);
  } catch (e) { await db.query("rollback"); console.error("failed", name, e.message); process.exitCode = 1; break; }
}
if (!process.exitCode) await db.query("commit");
await db.end();
