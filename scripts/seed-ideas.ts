/**
 * Pre-generates idea sets for every portion (incl. doubled readings) and major
 * holiday × 3 ages, so those topics never call the LLM at request time.
 *
 *   npm run seed:ideas                  # fill missing rows (~220)
 *   npm run seed:ideas -- --dry-run     # list missing rows, no LLM calls, no writes
 *   npm run seed:ideas -- --concurrency=2
 *
 * Idempotent: existing rows are skipped and never overwritten, so it is safe to rerun
 * (e.g. after a failure). Review seeded ideas by hand before launch.
 */
import { inArray } from "drizzle-orm";
import { pathToFileURL } from "node:url";
import type { Db } from "@/db";
import { ideaSets } from "@/db/schema";
import { AGES, ideaSetKey, saveIdeaSet, type Age } from "@/lib/cache";
import { generateIdeas as defaultGenerate } from "@/lib/llm/client";
import type { Ideas } from "@/lib/llm/schemas";
import { seedTopics, type Topic } from "@/lib/topics";

export type SeedJob = { key: string; topic: Topic; age: Age };

export type SeedOptions = {
  topics?: Topic[];
  ages?: readonly Age[];
  generate?: (topic: Topic, age: Age) => Promise<Ideas>;
  concurrency?: number;
  dryRun?: boolean;
  log?: (line: string) => void;
};

export type SeedResult = { total: number; created: number; skipped: number; failed: string[]; missing: SeedJob[] };

export function seedJobs(topics: Topic[] = seedTopics(), ages: readonly Age[] = AGES): SeedJob[] {
  return topics.flatMap((topic) => ages.map((age) => ({ key: ideaSetKey(topic.key, age), topic, age })));
}

/** Fills idea_sets rows that are missing. Existing rows are skipped; failures are reported and do not stop the run. */
export async function seedIdeas(db: Db, options: SeedOptions = {}): Promise<SeedResult> {
  const { generate = defaultGenerate, concurrency = 3, dryRun = false, log = () => {} } = options;
  const jobs = seedJobs(options.topics, options.ages);

  const existing = new Set(
    (await db.select({ key: ideaSets.key }).from(ideaSets).where(inArray(ideaSets.key, jobs.map((j) => j.key)))).map(
      (r) => r.key,
    ),
  );
  const missing = jobs.filter((j) => !existing.has(j.key));
  const result: SeedResult = { total: jobs.length, created: 0, skipped: jobs.length - missing.length, failed: [], missing };
  if (dryRun) return result;

  let next = 0;
  const worker = async () => {
    while (next < missing.length) {
      const job = missing[next++];
      try {
        const { ideas } = await generate(job.topic, job.age);
        await saveIdeaSet(db, { key: job.key, topic: job.topic.label, age: job.age, ideas });
        result.created++;
        log(`✓ ${job.key}`);
      } catch (err) {
        result.failed.push(job.key);
        log(`✗ ${job.key}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, missing.length)) }, worker));
  return result;
}

async function main(argv: string[]): Promise<number> {
  const dryRun = argv.includes("--dry-run");
  const concurrency = Number(argv.find((a) => a.startsWith("--concurrency="))?.split("=")[1] ?? 3);

  if (process.env.LLM_MOCK === "1" && !dryRun && !argv.includes("--allow-mock")) {
    console.error("LLM_MOCK=1 would fill the cache with the mock sample. Unset it, or pass --allow-mock for a test database.");
    return 1;
  }
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set. Add it to .env.local or the environment.");
    return 1;
  }

  const { getDb } = await import("@/db");
  const result = await seedIdeas(await getDb(), {
    dryRun,
    concurrency: Number.isInteger(concurrency) && concurrency > 0 ? concurrency : 3,
    log: (line) => console.log(line),
  });

  if (dryRun) {
    for (const job of result.missing) console.log(`would generate ${job.key}`);
    console.log(`${result.total} topic×age rows: ${result.skipped} present, ${result.missing.length} missing.`);
    return 0;
  }
  console.log(
    `${result.total} topic×age rows: ${result.created} created, ${result.skipped} already present, ${result.failed.length} failed.`,
  );
  if (result.failed.length) console.log("Rerun to retry the failed rows.");
  return result.failed.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      // Short message: the driver's error text repeats the whole query.
      const cause = err instanceof Error && err.cause instanceof Error ? err.cause.message : null;
      console.error(cause ?? (err instanceof Error ? err.message.split("\n")[0] : String(err)));
      process.exit(1);
    },
  );
}
