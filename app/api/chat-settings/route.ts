import { getDb } from "@/db";
import { handle } from "@/lib/api";
import { loadPrompts } from "@/lib/llm/promptStore";

/** GET → {ageChangeMessage}: chat text the client needs from /admin. */
export async function GET(): Promise<Response> {
  return handle(async () => {
    const { ageChange } = await loadPrompts(await getDb());
    return Response.json({ ageChangeMessage: ageChange });
  });
}
