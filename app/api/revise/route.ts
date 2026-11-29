import { z } from "zod";
import { getDb } from "@/db";
import { ageField, ApiError, callLlm, enforceNotBot, enforceRateLimit, handle, MESSAGES, readBody, sessionIdField } from "@/lib/api";
import { createVersion, getVersion } from "@/lib/cache";
import { reviseStory } from "@/lib/llm/client";
import type { Story } from "@/lib/llm/schemas";
import { getClientIp } from "@/lib/rateLimit";

export const maxDuration = 60;

const Body = z.object({
  versionId: z.uuid(),
  request: z.string().trim().min(1).max(500),
  age: ageField,
  sessionId: sessionIdField,
});

/**
 * POST {versionId, request, age, sessionId} → {versionId, version, story}.
 * Never cached: always calls the LLM and saves the result as version n+1.
 */
export async function POST(req: Request): Promise<Response> {
  return handle(req, async () => {
    await enforceNotBot();
    const { versionId, request, age, sessionId } = await readBody(req, Body);
    const db = await getDb();

    const parent = await getVersion<Story>(db, versionId);
    if (!parent || parent.sessionId !== sessionId) throw new ApiError(404, MESSAGES.versionNotFound);

    await enforceRateLimit(db, req);
    const story = await callLlm(() => reviseStory(parent.story, request, age, { sessionId, clientIp: getClientIp(req.headers) }));
    const version = await createVersion(db, { sessionId, parent, story, changeRequest: request });
    return Response.json({ versionId: version.id, version: version.version, story });
  });
}
