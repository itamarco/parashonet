import { beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { createTestDb, seededPrompts } from "@/tests/db";
import type { PromptTemplates } from "./prompts";
import { loadPrompts, savePrompts } from "./promptStore";

let db: Db;
let seeded: PromptTemplates;

beforeAll(async () => {
  db = createTestDb();
  seeded = await seededPrompts();
});

describe("promptStore", () => {
  it("loads the seeded prompts", async () => {
    expect(await loadPrompts(db)).toEqual(seeded);
  });

  it("saves and updates prompts", async () => {
    await savePrompts(db, { system: "one", ideas: "ideas {{topic}}" });
    await savePrompts(db, { system: "two" });
    expect(await loadPrompts(db)).toEqual({ ...seeded, system: "two", ideas: "ideas {{topic}}" });
  });

  it("throws when a prompt is missing, with no fallback", async () => {
    await savePrompts(db, { revise: "" });
    await expect(loadPrompts(db)).rejects.toThrow('Missing prompts in Redis hash "prompts": revise');
  });
});
