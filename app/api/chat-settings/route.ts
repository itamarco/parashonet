import { getDb } from "@/db";
import { handle } from "@/lib/api";
import { loadPrompts } from "@/lib/llm/promptStore";

/** GET → {ageChangeMessage}: chat text the client needs from /admin. */
export async function GET(req = new Request("http://localhost/api/chat-settings")): Promise<Response> {
  return handle(req, async () => {
    const { ageChange } = await loadPrompts(await getDb());
    return Response.json({ ageChangeMessage: ageChange });
  });
}
