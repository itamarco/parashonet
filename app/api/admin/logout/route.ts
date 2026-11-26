import { clearSessionCookie } from "@/lib/admin";
import { handle } from "@/lib/api";

/** POST → 204 and clears the admin session cookie. */
export async function POST(req = new Request("http://localhost/api/admin/logout", { method: "POST" })): Promise<Response> {
  return handle(req, async () => new Response(null, { status: 204, headers: { "Set-Cookie": clearSessionCookie() } }));
}
