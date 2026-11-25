export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

export const NETWORK_ERROR = "אין חיבור כרגע. בדקו את האינטרנט ונסו שוב.";
export const GENERIC_ERROR = "משהו השתבש. נסו שוב בעוד רגע.";

/** POSTs JSON and returns the data or the server's Hebrew `error` message. */
export async function postJson<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON body (e.g. a platform timeout page)
  }
  if (res.ok && data !== null) return { ok: true, data: data as T };
  const error = (data as { error?: unknown } | null)?.error;
  return { ok: false, error: typeof error === "string" && error ? error : GENERIC_ERROR };
}
