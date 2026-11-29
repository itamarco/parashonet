import { getDb } from "@/db";
import { isAdmin } from "@/lib/admin";
import { errorResponse, handle } from "@/lib/api";
import { clearCache } from "@/lib/cache";

/** DELETE → wipes cached idea sets and stories; returns {ideaSets, stories} removed counts. */
export async function DELETE(req: Request): Promise<Response> {
  return handle(req, async () => {
    const db = await getDb();
    if (!(await isAdmin(db, req))) return errorResponse(401, "Not logged in.");
    return Response.json(await clearCache(db));
  });
}
