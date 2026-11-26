import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { promptSettings } from "@/db/schema";
import { createTestDb, seededPrompts } from "@/tests/db";
import type { PromptTemplates } from "./prompts";
import { loadPrompts, savePrompts } from "./promptStore";

let db: Db;
let client: PGlite;
let seeded: PromptTemplates;

beforeAll(async () => {
  ({ db, client } = await createTestDb());
  seeded = await seededPrompts();
});
afterAll(async () => {
  await client.close();
});

describe("promptStore", () => {
  it("loads the prompts the migrations seed", async () => {
    expect(await loadPrompts(db)).toEqual(seeded);
  });

  it("saves and updates prompts", async () => {
    await savePrompts(db, { system: "one", ideas: "ideas {{topic}}" });
    await savePrompts(db, { system: "two" });
    expect(await loadPrompts(db)).toEqual({ ...seeded, system: "two", ideas: "ideas {{topic}}" });
  });

  it("throws when a prompt is missing, with no fallback", async () => {
    await db.delete(promptSettings).where(eq(promptSettings.key, "revise"));
    await expect(loadPrompts(db)).rejects.toThrow("Missing prompts in prompt_settings: revise");
  });
});
