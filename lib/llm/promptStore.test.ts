import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import type { Db } from "@/db";
import { promptSettings } from "@/db/schema";
import { createTestDb } from "@/tests/db";
import { DEFAULT_PROMPTS } from "./prompts";
import { loadPrompts, savePrompts } from "./promptStore";

let db: Db;
let client: PGlite;

beforeAll(async () => {
  ({ db, client } = await createTestDb());
});
afterAll(async () => {
  await client.close();
});

describe("promptStore", () => {
  it("returns the defaults when nothing is saved", async () => {
    expect(await loadPrompts(db)).toEqual(DEFAULT_PROMPTS);
  });

  it("saves overrides, updates them, and removes them when set back to the default", async () => {
    await savePrompts(db, { system: "one", ideas: "ideas {{topic}}" });
    await savePrompts(db, { system: "two" });
    expect(await loadPrompts(db)).toEqual({ ...DEFAULT_PROMPTS, system: "two", ideas: "ideas {{topic}}" });

    await savePrompts(db, { system: `${DEFAULT_PROMPTS.system}\n`, ideas: DEFAULT_PROMPTS.ideas });
    expect(await loadPrompts(db)).toEqual(DEFAULT_PROMPTS);
    expect(await db.select().from(promptSettings)).toEqual([]);
  });
});
