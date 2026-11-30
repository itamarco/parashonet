import { afterEach, describe, expect, it, vi } from "vitest";
import { PROMPTS_KEY } from "./defaultPrompts";
import { getDb, MEMORY_FLAG } from "./index";

afterEach(() => vi.unstubAllEnvs());

describe("getDb", () => {
  it("requires the Upstash URL and token", async () => {
    vi.stubEnv(MEMORY_FLAG, "");
    for (const name of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"]) {
      vi.stubEnv(name, "");
    }
    await expect(getDb()).rejects.toThrow("Redis is not configured");
  });

  it("refuses the in-memory store unless LLM_MOCK=1", async () => {
    vi.stubEnv(MEMORY_FLAG, "1");
    vi.stubEnv("LLM_MOCK", "");
    await expect(getDb()).rejects.toThrow("only for test runs");
  });

  it("gives one seeded in-memory store for DB_MEMORY=1 with the mock LLM", async () => {
    vi.stubEnv(MEMORY_FLAG, "1");
    vi.stubEnv("LLM_MOCK", "1");
    const db = await getDb();
    expect(await getDb()).toBe(db);
    expect(Object.keys(await db.hgetall(PROMPTS_KEY))).toHaveLength(5);
  });
});
