import { clearSessionCookie } from "@/lib/admin";

/** POST → 204 and clears the admin session cookie. */
export async function POST(): Promise<Response> {
  return new Response(null, { status: 204, headers: { "Set-Cookie": clearSessionCookie() } });
}
