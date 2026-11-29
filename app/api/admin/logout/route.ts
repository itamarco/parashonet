import { getDb } from "@/db";
import { endSession } from "@/lib/admin";
import { handle } from "@/lib/api";

/** POST → 204; revokes the admin session on the server and clears the cookie. */
export async function POST(req: Request): Promise<Response> {
  return handle(req, async () =>
    new Response(null, { status: 204, headers: { "Set-Cookie": await endSession(await getDb(), req) } }));
}
