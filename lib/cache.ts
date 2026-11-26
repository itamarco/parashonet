import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { ideaSets, stories, storyVersions } from "@/db/schema";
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

export async function getIdeaSet<T>(db: Db, key: string): Promise<T | null> {
  const [row] = await db.select({ ideas: ideaSets.ideas }).from(ideaSets).where(eq(ideaSets.key, key)).limit(1);
  return row ? (row.ideas as T) : null;
}

/** Saves an idea set. The first write wins if two requests race. */
export async function saveIdeaSet<T>(
  db: Db,
  entry: { key: string; topic: string; age: Age; ideas: T },
): Promise<void> {
  await db.insert(ideaSets).values(entry).onConflictDoNothing({ target: ideaSets.key });
}

export async function getStory<T>(db: Db, key: string): Promise<T | null> {
  const [row] = await db.select({ story: stories.story }).from(stories).where(eq(stories.key, key)).limit(1);
  return row ? (row.story as T) : null;
}

/** Saves a generated story. The first write wins if two requests race. */
export async function saveStory<T>(db: Db, entry: { key: string; story: T; model: string }): Promise<void> {
  await db.insert(stories).values(entry).onConflictDoNothing({ target: stories.key });
}

/**
 * Wipes the idea-set and story caches. Story versions are kept: they are user sessions, not cache.
 * Returns how many rows were removed from each table.
 */
export async function clearCache(db: Db): Promise<{ ideaSets: number; stories: number }> {
  const removedIdeas = await db.delete(ideaSets).returning({ key: ideaSets.key });
  const removedStories = await db.delete(stories).returning({ key: stories.key });
  return { ideaSets: removedIdeas.length, stories: removedStories.length };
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
  const [row] = await db.select().from(storyVersions).where(eq(storyVersions.id, id)).limit(1);
  return row ? ({ ...row, story: row.story as T } as StoryVersion<T>) : null;
}

/**
 * Creates a story version. Without a parent it is version 1; with a parent it is
 * the parent's version + 1 in the parent's session.
 */
export async function createVersion<T>(
  db: Db,
  input: { sessionId: string; story: T; parent?: StoryVersion<unknown> | null; changeRequest?: string | null },
): Promise<StoryVersion<T>> {
  const { parent } = input;
  const [row] = await db
    .insert(storyVersions)
    .values({
      sessionId: parent?.sessionId ?? input.sessionId,
      parentId: parent?.id ?? null,
      version: parent ? parent.version + 1 : 1,
      story: input.story,
      changeRequest: input.changeRequest ?? null,
    })
    .returning();
  return { ...row, story: row.story as T } as StoryVersion<T>;
}
