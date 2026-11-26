import { logError } from "./logger";

/** Logs HTTP and network failures without inspecting request bodies or auth headers. */
export async function fetchLogged(path: string, init?: RequestInit): Promise<Response> {
  const context = { path: path.split("?")[0], method: init?.method ?? "GET" };
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch (error) {
    logError("Browser API request failed: network error", { ...context, error });
    throw error;
  }
  if (!response.ok) {
    logError("Browser API request failed: HTTP error", {
      ...context, status: response.status, requestId: response.headers.get("X-Request-ID") ?? undefined,
    });
  }
  return response;
}
