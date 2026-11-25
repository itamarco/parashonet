import { getDb } from "@/db";
import { DEFAULT_AGE_CHANGE_MESSAGE } from "@/lib/flow";
import { loadPrompts } from "@/lib/llm/promptStore";

/**
 * GET → {ageChangeMessage}: chat text the client needs from /admin.
 * Falls back to the default when the database is unavailable, so the chat still works.
 */
export async function GET(): Promise<Response> {
  let ageChangeMessage = DEFAULT_AGE_CHANGE_MESSAGE;
  try {
    ageChangeMessage = (await loadPrompts(await getDb())).ageChange;
  } catch (err) {
    console.error("chat-settings: using defaults", err);
  }
  return Response.json({ ageChangeMessage });
}
