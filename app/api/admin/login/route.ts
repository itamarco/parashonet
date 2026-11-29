import { z } from "zod";
import { getDb } from "@/db";
import { adminPassword, allowLoginAttempt, checkPassword, createSession } from "@/lib/admin";
import { errorResponse, handle, readBody } from "@/lib/api";

const Body = z.object({ password: z.string().max(200) });

/** POST {password} → 204 with the admin session cookie, or 401. */
export async function POST(req: Request): Promise<Response> {
  return handle(req, async () => {
    if (!adminPassword()) return errorResponse(503, "Admin panel is disabled: ADMIN_PASSWORD is not set.");
    const { password } = await readBody(req, Body);
    const db = await getDb();
    if (!(await allowLoginAttempt(db, req))) {
      return errorResponse(429, "Too many login attempts. Try again in an hour.");
    }
    if (!checkPassword(password)) return errorResponse(401, "Wrong password.");
    return new Response(null, { status: 204, headers: { "Set-Cookie": await createSession(db) } });
  });
}
