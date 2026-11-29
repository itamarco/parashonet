import { z } from "zod";
import { getDb } from "@/db";
import { isAdmin } from "@/lib/admin";
import { errorResponse, handle, readBody } from "@/lib/api";
import { missingPlaceholders, PROMPT_FIELDS } from "@/lib/llm/prompts";
import { loadPrompts, savePrompts } from "@/lib/llm/promptStore";

const template = z.string().trim().min(1).max(20_000);
const Body = z
  .object({
    system: template,
    ideas: template,
    story: template,
    revise: template,
    // Goes into /api/revise as the change request, which allows 500 characters.
    ageChange: z.string().trim().min(1).max(300),
  })
  .partial();

function unauthorized(): Response {
  return errorResponse(401, "Not logged in.");
}

async function current(): Promise<Response> {
  const prompts = await loadPrompts(await getDb());
  return Response.json({ prompts, fields: PROMPT_FIELDS });
}

/** GET → {prompts, fields} for the admin panel. */
export async function GET(req: Request): Promise<Response> {
  return handle(req, async () => ((await isAdmin(await getDb(), req)) ? current() : unauthorized()));
}

/** PUT {system?, ideas?, story?, revise?, ageChange?} → saves the edits and returns the same as GET. */
export async function PUT(req: Request): Promise<Response> {
  return handle(req, async () => {
    if (!(await isAdmin(await getDb(), req))) return unauthorized();
    const edits = await readBody(req, Body);
    const missing = Object.entries(missingPlaceholders(edits));
    if (missing.length) {
      const list = missing.map(([key, names]) => `${key}: ${names.map((n) => `{{${n}}}`).join(", ")}`);
      return errorResponse(400, `Missing required placeholders. ${list.join("; ")}`);
    }
    await savePrompts(await getDb(), edits);
    return current();
  });
}
