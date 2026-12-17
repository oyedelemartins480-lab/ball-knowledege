// Applies db/*.sql in order, once each.
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import { connection } from "../lib/connection.mjs";
const url = process.env.DATABASE_URL;
if (!url) { console.error("Set DATABASE_URL first."); process.exit(1); }
const db = new pg.Client(connection());
await db.connect();
await db.query("create schema if not exists app");
await db.query("create table if not exists app.migrations (name text primary key, applied_at timestamptz not null default now())");
await db.query("alter table app.migrations enable row level security");
const done = new Set((await db.query("select name from app.migrations")).rows.map((r) => r.name));
for (const name of (await readdir("db")).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(name)) continue;
  try {
    await db.query("begin");
    await db.query(await readFile(`db/${name}`, "utf8"));
    await db.query("insert into app.migrations (name) values ($1)", [name]);
    await db.query("commit");
    console.log("applied", name);
  } catch (e) { await db.query("rollback"); console.error("failed", name, e.message); process.exitCode = 1; break; }
}
await db.end();
