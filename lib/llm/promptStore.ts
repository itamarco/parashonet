import type { Db } from "@/db";
import { PROMPTS_KEY } from "@/db/defaultPrompts";
import { PROMPT_KEYS, type PromptKey, type PromptTemplates } from "./prompts";

function isPromptKey(key: string): key is PromptKey {
  return (PROMPT_KEYS as readonly string[]).includes(key);
}

/** How long a server process reuses prompts it read, so most requests skip Redis. */
const CACHE_MS = 60_000;
let cached: { db: Db; prompts: PromptTemplates; at: number } | null = null;

/**
 * The prompts in use, from the `prompts` hash in Redis. The store is the only source:
 * a missing prompt is an error, not a silent fallback. Cached in memory for a minute,
 * so an /admin edit reaches other server instances within that time.
 */
export async function loadPrompts(db: Db): Promise<PromptTemplates> {
  if (cached && cached.db === db && Date.now() - cached.at < CACHE_MS) return cached.prompts;
  const hash = await db.hgetall(PROMPTS_KEY);
  const prompts: Partial<PromptTemplates> = {};
  for (const [key, value] of Object.entries(hash)) if (isPromptKey(key)) prompts[key] = value;
  const missing = PROMPT_KEYS.filter((key) => !prompts[key]?.trim());
  if (missing.length) throw new Error(`Missing prompts in Redis hash "${PROMPTS_KEY}": ${missing.join(", ")}`);
  cached = { db, prompts: prompts as PromptTemplates, at: Date.now() };
  return cached.prompts;
}

/** Saves admin edits. */
export async function savePrompts(db: Db, edits: Partial<PromptTemplates>): Promise<void> {
  const fields: Record<string, string> = {};
  for (const key of PROMPT_KEYS) if (edits[key] !== undefined) fields[key] = edits[key];
  await db.hset(PROMPTS_KEY, fields);
  cached = null;
}
