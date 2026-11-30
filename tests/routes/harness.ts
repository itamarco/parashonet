import type { MemoryDb } from "@/db/memory";
import { createTestDb } from "@/tests/db";

/**
 * Shared state for route tests. Each test file mocks "@/db" so getDb() returns
 * `state.db`, a fresh in-memory store seeded with the default prompts.
 */
export const state: { db: MemoryDb | null } = { db: null };

export async function resetDb(): Promise<MemoryDb> {
  state.db = createTestDb();
  return state.db;
}

export function post(path: string, body: unknown, ip = "203.0.113.1"): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
