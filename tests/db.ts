import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "@/db";
import * as schema from "@/db/schema";

/** In-memory Postgres with the real migrations applied. */
export async function createTestDb(): Promise<{ db: Db; client: PGlite }> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  // Resolve from the file path string: under jsdom the global URL is not Node's.
  await migrate(db, { migrationsFolder: join(dirname(fileURLToPath(import.meta.url)), "../db/migrations") });
  return { db: db as unknown as Db, client };
}
