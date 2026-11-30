/**
 * Writes the default prompts (db/defaultPrompts.ts) to Redis. Only missing prompts are
 * written, so prompts edited in /admin are kept. Safe to rerun.
 *
 *   npm run seed:prompts
 *   npm run seed:prompts -- --dry-run   # show which prompts are missing, no writes
 */
import { pathToFileURL } from "node:url";
import type { Db } from "@/db";
import { DEFAULT_PROMPTS, PROMPTS_KEY } from "@/db/defaultPrompts";
import { PROMPT_KEYS, type PromptKey } from "@/lib/llm/prompts";

/** Writes default prompts that are missing or empty; returns the keys it wrote (or would write). */
export async function seedPrompts(db: Db, options: { dryRun?: boolean } = {}): Promise<PromptKey[]> {
  const current = await db.hgetall(PROMPTS_KEY);
  const missing = PROMPT_KEYS.filter((key) => !current[key]?.trim());
  if (!options.dryRun && missing.length) {
    await db.hset(PROMPTS_KEY, Object.fromEntries(missing.map((key) => [key, DEFAULT_PROMPTS[key]])));
  }
  return missing;
}

async function main(argv: string[]): Promise<number> {
  const dryRun = argv.includes("--dry-run");
  const { getDb } = await import("@/db");
  const missing = await seedPrompts(await getDb(), { dryRun });
  if (!missing.length) console.log("All prompts are present; nothing to write.");
  else console.log(`${dryRun ? "Would write" : "Wrote"}: ${missing.join(", ")}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    },
  );
}
