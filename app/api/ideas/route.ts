import { z } from "zod";
import { getDb } from "@/db";
import { ageField, callLlm, enforceNotBot, enforceRateLimit, handle, readBody } from "@/lib/api";
import { getIdeaSet, ideaSetKey, saveIdeaSet } from "@/lib/cache";
import { generateIdeas } from "@/lib/llm/client";
import type { Idea } from "@/lib/llm/schemas";
import { getClientIp } from "@/lib/rateLimit";
import { normaliseTopic } from "@/lib/topics";

export const maxDuration = 60;

const Body = z.object({
  topic: z.string().trim().min(1).max(200),
  age: ageField,
});

/** POST {topic, age} → {topic, age, ideas, cached}. Cache first; the LLM only on a miss. */
export async function POST(req: Request): Promise<Response> {
  return handle(req, async () => {
    await enforceNotBot();
    const { topic: text, age } = await readBody(req, Body);
    const db = await getDb();
    const topic = normaliseTopic(text);
    const key = ideaSetKey(topic.key, age);

    const cached = await getIdeaSet<Idea[]>(db, key);
    if (cached) return Response.json({ topic, age, ideas: cached, cached: true });

    await enforceRateLimit(db, req, { freeTopic: topic.kind === "free" });
    const { ideas } = await callLlm(() => generateIdeas(topic, age, { clientIp: getClientIp(req.headers) }));
    await saveIdeaSet(db, { key, topic: topic.label, age, ideas });
    return Response.json({ topic, age, ideas, cached: false });
  });
}
