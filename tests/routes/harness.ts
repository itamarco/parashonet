import type { PGlite } from "@electric-sql/pglite";
import type { Db } from "@/db";
import { createTestDb } from "@/tests/db";

/**
 * Shared state for route tests. Each test file mocks "@/db" so getDb() returns
 * `state.db`, a fresh in-memory Postgres with the real migrations.
 */
export const state: { db: Db | null; client: PGlite | null } = { db: null, client: null };

export async function resetDb(): Promise<Db> {
  await state.client?.close();
  const { db, client } = await createTestDb();
  state.db = db;
  state.client = client;
  return db;
}

export function post(path: string, body: unknown, ip = "203.0.113.1"): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
