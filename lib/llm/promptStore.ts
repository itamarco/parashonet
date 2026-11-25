import { sql } from "drizzle-orm";
import type { Db } from "@/db";
import { promptSettings } from "@/db/schema";
import { PROMPT_KEYS, type PromptKey, type PromptTemplates } from "./prompts";

function isPromptKey(key: string): key is PromptKey {
  return (PROMPT_KEYS as readonly string[]).includes(key);
}

/**
 * The prompts in use. The database is the only source: a missing prompt is an error,
 * not a silent fallback.
 */
export async function loadPrompts(db: Db): Promise<PromptTemplates> {
  const rows = await db.select({ key: promptSettings.key, value: promptSettings.value }).from(promptSettings);
  const prompts: Partial<PromptTemplates> = {};
  for (const row of rows) if (isPromptKey(row.key)) prompts[row.key] = row.value;
  const missing = PROMPT_KEYS.filter((key) => !prompts[key]?.trim());
  if (missing.length) throw new Error(`Missing prompts in prompt_settings: ${missing.join(", ")}`);
  return prompts as PromptTemplates;
}

/** Saves admin edits. */
export async function savePrompts(db: Db, edits: Partial<PromptTemplates>): Promise<void> {
  for (const key of PROMPT_KEYS) {
    const value = edits[key];
    if (value === undefined) continue;
    await db
      .insert(promptSettings)
      .values({ key, value })
      .onConflictDoUpdate({ target: promptSettings.key, set: { value, updatedAt: sql`now()` } });
  }
}
