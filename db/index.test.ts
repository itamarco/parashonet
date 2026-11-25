import { sql } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDb, LOCAL_DB_URL } from "./index";

afterEach(() => vi.unstubAllEnvs());

describe("getDb", () => {
  it("requires DATABASE_URL", async () => {
    vi.stubEnv("DATABASE_URL", "");
    await expect(getDb()).rejects.toThrow("DATABASE_URL is not set");
  });

  it("refuses the in-memory database unless LLM_MOCK=1", async () => {
    vi.stubEnv("DATABASE_URL", LOCAL_DB_URL);
    vi.stubEnv("LLM_MOCK", "");
    await expect(getDb()).rejects.toThrow("only for test runs");
  });

  it("gives one migrated in-memory database for pglite:memory with the mock LLM", async () => {
    vi.stubEnv("DATABASE_URL", LOCAL_DB_URL);
    vi.stubEnv("LLM_MOCK", "1");
    const db = await getDb();
    expect(await getDb()).toBe(db);
    const rows = await db.execute(sql`select count(*)::int as n from idea_sets`);
    expect(rows).toBeTruthy();
  });
});
