import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/** Any Drizzle Postgres database with our schema (Neon in the app, PGlite in tests). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/** DATABASE_URL value for an in-memory database (e2e and local demos with the mock LLM). */
export const LOCAL_DB_URL = "pglite:memory";

let neonDb: Db | undefined;

/**
 * The app database. Neon over HTTP for a postgres:// URL. For `pglite:memory` (only
 * allowed with LLM_MOCK=1), an in-memory Postgres with the migrations applied.
 */
export async function getDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  if (url === LOCAL_DB_URL) return getLocalDb();
  neonDb ??= drizzle(neon(url), { schema });
  return neonDb;
}

// One shared instance per server process: in dev, routes may load their own copy of
// this module, so the instance lives on globalThis.
const g = globalThis as typeof globalThis & { __parashonetLocalDb?: Promise<Db> };

function getLocalDb(): Promise<Db> {
  if (process.env.LLM_MOCK !== "1") {
    throw new Error(`DATABASE_URL=${LOCAL_DB_URL} is only for test runs with LLM_MOCK=1`);
  }
  g.__parashonetLocalDb ??= (async () => {
    const [{ PGlite }, { drizzle: drizzlePglite }, { migrate }, path] = await Promise.all([
      import("@electric-sql/pglite"),
      import("drizzle-orm/pglite"),
      import("drizzle-orm/pglite/migrator"),
      import("node:path"),
    ]);
    const db = drizzlePglite(new PGlite(), { schema });
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "db/migrations") });
    return db as unknown as Db;
  })();
  return g.__parashonetLocalDb;
}

export { schema };
