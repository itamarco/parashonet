import { z } from "zod";
import { getDb } from "@/db";
import { ageField, callLlm, enforceNotBot, enforceRateLimit, handle, readBody, sessionIdField } from "@/lib/api";
import { createVersion, getStory, saveStory, storyKey } from "@/lib/cache";
import { generateStory, modelName } from "@/lib/llm/client";
import type { Story } from "@/lib/llm/schemas";
import { normaliseTopic } from "@/lib/topics";

export const maxDuration = 60;

const Body = z.object({
  topic: z.string().trim().min(1).max(200),
  /** A card from /api/ideas, or the parent's own idea (title only). */
  idea: z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(500).optional().default(""),
  }),
  age: ageField,
  sessionId: sessionIdField,
});

/**
 * POST {topic, idea, age, sessionId} → {versionId, version, story, cached}.
 * Uses the cached story when there is one, then saves it as version 1 for this session.
 */
export async function POST(req: Request): Promise<Response> {
  return handle(req, async () => {
    await enforceNotBot();
    const { topic: text, idea, age, sessionId } = await readBody(req, Body);
    const db = await getDb();
    const topic = normaliseTopic(text);
    const key = storyKey(topic.key, idea.title, age);

    let story = await getStory<Story>(db, key);
    const cached = story !== null;
    if (!story) {
      await enforceRateLimit(db, req);
      story = await callLlm(() => generateStory(topic, idea, age, { sessionId }));
      await saveStory(db, { key, story, model: modelName() });
    }

    const version = await createVersion(db, { sessionId, story });
    return Response.json({ versionId: version.id, version: version.version, story, cached });
  });
}
