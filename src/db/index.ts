import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

function createPool() {
  const created = new Pool({
    connectionString: databaseUrl,
    // Fail fast, so the interface can report a broken connection instead of hanging.
    connectionTimeoutMillis: 5_000,
  });
  // Without a listener, losing an idle connection would take the whole process down.
  created.on("error", (error) => console.error("[db] idle connection lost:", error.message));
  return created;
}

export const pool = (globalForDb.__arenaNextJsPostgresqlPool ??= createPool());

export const db = drizzle(pool);

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Either the shared client or an open transaction. */
export type Executor = typeof db | Transaction;
