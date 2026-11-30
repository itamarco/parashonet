import { DEFAULT_PROMPTS } from "@/db/defaultPrompts";
import { MemoryDb } from "@/db/memory";
import type { PromptTemplates } from "@/lib/llm/prompts";

/** In-memory store seeded with the default prompts, like a freshly seeded Redis. */
export function createTestDb(): MemoryDb {
  return MemoryDb.seeded();
}

/** The prompts a seeded store starts with. */
export async function seededPrompts(): Promise<PromptTemplates> {
  return { ...DEFAULT_PROMPTS };
}
