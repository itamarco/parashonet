import { inArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { promptSettings } from "@/db/schema";
import { DEFAULT_PROMPTS, PROMPT_KEYS, type PromptKey, type PromptTemplates } from "./prompts";

function isPromptKey(key: string): key is PromptKey {
  return (PROMPT_KEYS as readonly string[]).includes(key);
}

/** The prompts in use: admin overrides from the database over the defaults in code. */
export async function loadPrompts(db: Db): Promise<PromptTemplates> {
  const rows = await db.select({ key: promptSettings.key, value: promptSettings.value }).from(promptSettings);
  const prompts = { ...DEFAULT_PROMPTS };
  for (const row of rows) if (isPromptKey(row.key)) prompts[row.key] = row.value;
  return prompts;
}

/**
 * Saves admin edits. A value equal to the default (after trimming) removes the
 * override, so later changes to the default in code apply again.
 */
export async function savePrompts(db: Db, edits: Partial<PromptTemplates>): Promise<void> {
  const reset: PromptKey[] = [];
  for (const key of PROMPT_KEYS) {
    const value = edits[key];
    if (value === undefined) continue;
    if (value.trim() === DEFAULT_PROMPTS[key].trim()) {
      reset.push(key);
      continue;
    }
    await db
      .insert(promptSettings)
      .values({ key, value })
      .onConflictDoUpdate({ target: promptSettings.key, set: { value, updatedAt: sql`now()` } });
  }
  if (reset.length) await db.delete(promptSettings).where(inArray(promptSettings.key, reset));
}
