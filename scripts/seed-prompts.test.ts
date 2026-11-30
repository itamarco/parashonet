import { describe, expect, it } from "vitest";
import { DEFAULT_PROMPTS, PROMPTS_KEY } from "@/db/defaultPrompts";
import { MemoryDb } from "@/db/memory";
import { seedPrompts } from "./seed-prompts";

describe("seedPrompts", () => {
  it("writes every prompt into an empty store", async () => {
    const db = new MemoryDb();
    expect(await seedPrompts(db)).toEqual(["system", "ideas", "story", "revise", "ageChange"]);
    expect(await db.hgetall(PROMPTS_KEY)).toEqual(DEFAULT_PROMPTS);
  });

  it("keeps prompts edited in /admin and fills only missing ones", async () => {
    const db = new MemoryDb();
    await db.hset(PROMPTS_KEY, { system: "edited", story: "  " });
    expect(await seedPrompts(db)).toEqual(["ideas", "story", "revise", "ageChange"]);
    expect((await db.hgetall(PROMPTS_KEY)).system).toBe("edited");
  });

  it("writes nothing on a dry run", async () => {
    const db = new MemoryDb();
    expect(await seedPrompts(db, { dryRun: true })).toHaveLength(5);
    expect(await db.hgetall(PROMPTS_KEY)).toEqual({});
  });
});
