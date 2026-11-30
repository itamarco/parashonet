import type { Db } from "@/db";
import { normaliseText } from "./topics";

export const AGES = ["3-5", "6-8", "9-12"] as const;
export type Age = (typeof AGES)[number];

export function isAge(value: unknown): value is Age {
  return typeof value === "string" && (AGES as readonly string[]).includes(value);
}

/** Cache key for an idea set: canonical topic key + age. */
export function ideaSetKey(topicKey: string, age: Age): string {
  return `${topicKey}|${age}`;
}

/** Cache key for a story: canonical topic key + age + the chosen idea's title. */
export function storyKey(topicKey: string, ideaTitle: string, age: Age): string {
  return `${topicKey}|${age}|${normaliseText(ideaTitle)}`;
}

/** Cached ideas, stories and story versions expire after 90 days. */
export const CACHE_TTL_SECONDS = 90 * 24 * 60 * 60;

const IDEA_PREFIX = "idea:";
const STORY_PREFIX = "story:";
const VERSION_PREFIX = "ver:";

async function getJson<T>(db: Db, key: string): Promise<T | null> {
  const raw = await db.get(key);
  return raw === null ? null : (JSON.parse(raw) as T);
}

export async function getIdeaSet<T>(db: Db, key: string): Promise<T | null> {
  return getJson<T>(db, IDEA_PREFIX + key);
}

/**
 * Saves an idea set. The first write wins if two requests race. Expires after 90 days,
 * unless `permanent` (seeded idea sets, see scripts/seed-ideas.ts).
 */
export async function saveIdeaSet<T>(
  db: Db,
  entry: { key: string; ideas: T },
  options: { permanent?: boolean } = {},
): Promise<void> {
  await db.set(IDEA_PREFIX + entry.key, JSON.stringify(entry.ideas), {
    onlyIfMissing: true,
    ttlSeconds: options.permanent ? undefined : CACHE_TTL_SECONDS,
  });
}

/** Which of `keys` already have an idea set. */
export async function existingIdeaSets(db: Db, keys: string[]): Promise<Set<string>> {
  const found = await Promise.all(keys.map(async (key) => ((await db.get(IDEA_PREFIX + key)) === null ? null : key)));
  return new Set(found.filter((key): key is string => key !== null));
}

export async function getStory<T>(db: Db, key: string): Promise<T | null> {
  return getJson<T>(db, STORY_PREFIX + key);
}

/** Saves a generated story for 90 days. The first write wins if two requests race. */
export async function saveStory<T>(db: Db, entry: { key: string; story: T }): Promise<void> {
  await db.set(STORY_PREFIX + entry.key, JSON.stringify(entry.story), {
    onlyIfMissing: true,
    ttlSeconds: CACHE_TTL_SECONDS,
  });
}

/**
 * Wipes the idea-set and story caches. Story versions are kept: they are user sessions, not cache.
 * Returns how many entries were removed from each.
 */
export async function clearCache(db: Db): Promise<{ ideaSets: number; stories: number }> {
  const ideaKeys = await db.keys(IDEA_PREFIX);
  const storyKeys = await db.keys(STORY_PREFIX);
  return { ideaSets: await db.del(...ideaKeys), stories: await db.del(...storyKeys) };
}

export type StoryVersion<T> = {
  id: string;
  sessionId: string;
  parentId: string | null;
  version: number;
  story: T;
  changeRequest: string | null;
  createdAt: Date;
};

export async function getVersion<T>(db: Db, id: string): Promise<StoryVersion<T> | null> {
  const row = await getJson<Omit<StoryVersion<T>, "createdAt"> & { createdAt: string }>(db, VERSION_PREFIX + id);
  return row ? { ...row, createdAt: new Date(row.createdAt) } : null;
}

/**
 * Creates a story version, kept for 90 days. Without a parent it is version 1; with a
 * parent it is the parent's version + 1 in the parent's session.
 */
export async function createVersion<T>(
  db: Db,
  input: { sessionId: string; story: T; parent?: StoryVersion<unknown> | null; changeRequest?: string | null },
): Promise<StoryVersion<T>> {
  const { parent } = input;
  const version: StoryVersion<T> = {
    id: crypto.randomUUID(),
    sessionId: parent?.sessionId ?? input.sessionId,
    parentId: parent?.id ?? null,
    version: parent ? parent.version + 1 : 1,
    story: input.story,
    changeRequest: input.changeRequest ?? null,
    createdAt: new Date(),
  };
  await db.set(VERSION_PREFIX + version.id, JSON.stringify(version), { ttlSeconds: CACHE_TTL_SECONDS });
  return version;
}
