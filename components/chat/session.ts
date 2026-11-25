const KEY = "parashonet.sessionId";

/** Anonymous id kept in localStorage; used to own story versions. */
export function getSessionId(): string {
  try {
    const existing = window.localStorage.getItem(KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    window.localStorage.setItem(KEY, id);
    return id;
  } catch {
    // Storage blocked (private mode): fall back to a per-page id.
    return (memoryId ??= crypto.randomUUID());
  }
}

let memoryId: string | undefined;
