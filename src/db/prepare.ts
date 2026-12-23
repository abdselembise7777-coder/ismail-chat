import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { pool } from ".";

const LOCK_ID = 48_220_617;

/**
 * Creates missing tables when the server starts, so a brand-new database works without extra steps.
 * A failure is only logged: the app still starts, and its API explains the problem to whoever uses it.
 */
export async function prepareDatabase() {
  try {
    const client = await pool.connect();
    try {
      // Only one server at a time, in case several start together.
      await client.query("select pg_advisory_lock($1)", [LOCK_ID]);
      await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "drizzle") });
    } finally {
      await client.query("select pg_advisory_unlock($1)", [LOCK_ID]).catch(() => undefined);
      client.release();
    }
  } catch (error) {
    console.error("[db] the tables could not be prepared:", error);
  }
}
