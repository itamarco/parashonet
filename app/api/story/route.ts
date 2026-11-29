import { z } from "zod";
import { getDb, type Db } from "@/db";
import { ageField, callLlm, enforceNotBot, enforceRateLimit, handle, readBody, sessionIdField } from "@/lib/api";
import { type Age, createVersion, getIdeaSet, getStory, ideaSetKey, saveStory, storyKey } from "@/lib/cache";
import { generateStory, modelName } from "@/lib/llm/client";
import type { Idea, Story } from "@/lib/llm/schemas";
import { getClientIp } from "@/lib/rateLimit";
import { normaliseText, normaliseTopic } from "@/lib/topics";

export const maxDuration = 60;

const Body = z.object({
  topic: z.string().trim().min(1).max(200),
  /**
   * A card from /api/ideas, or the parent's own idea. Only the title is used: the
   * description comes from the cached idea set, never from the client, because the
   * story cache is shared by everyone and keyed on the title alone.
   */
  idea: z.object({ title: z.string().trim().min(1).max(200) }),
  age: ageField,
  sessionId: sessionIdField,
});

/** The cached idea card with this title, or the title alone (the parent's own idea). */
async function resolveIdea(db: Db, topicKey: string, age: Age, title: string): Promise<Pick<Idea, "title" | "description">> {
  const cards = await getIdeaSet<Idea[]>(db, ideaSetKey(topicKey, age));
  const wanted = normaliseText(title);
  const card = cards?.find((c) => normaliseText(c.title) === wanted);
  return card ? { title: card.title, description: card.description } : { title, description: "" };
}

/**
 * POST {topic, idea, age, sessionId} → {versionId, version, story, cached}.
 * Uses the cached story when there is one, then saves it as version 1 for this session.
 */
export async function POST(req: Request): Promise<Response> {
  return handle(req, async () => {
    await enforceNotBot();
    const { topic: text, idea: requested, age, sessionId } = await readBody(req, Body);
    const db = await getDb();
    const topic = normaliseTopic(text);
    const idea = await resolveIdea(db, topic.key, age, requested.title);
    const key = storyKey(topic.key, idea.title, age);

    let story = await getStory<Story>(db, key);
    const cached = story !== null;
    if (!story) {
      await enforceRateLimit(db, req, { freeTopic: topic.kind === "free" });
      story = await callLlm(() => generateStory(topic, idea, age, { sessionId, clientIp: getClientIp(req.headers) }));
      await saveStory(db, { key, story, model: modelName() });
    }

    const version = await createVersion(db, { sessionId, story });
    return Response.json({ versionId: version.id, version: version.version, story, cached });
  });
}
