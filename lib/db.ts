import pg from "pg";
import { connection } from "./connection.mjs";
const g = globalThis as unknown as { pool?: pg.Pool };
export const pool = (g.pool ??= new pg.Pool({
  ...connection(),
  max: 5, // small on purpose: serverless runs many copies of this
  connectionTimeoutMillis: 8000,
  idleTimeoutMillis: 10000,
}));
export async function tx<T>(work: (db: pg.PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query("begin");
    const out = await work(db);
    await db.query("commit");
    return out;
  } catch (e) {
    await db.query("rollback").catch(() => {});
    throw e;
  } finally {
    db.release();
  }
}
