import { resumeState, type FlowState } from "@/lib/flow";
import { logError } from "@/lib/logger";

/**
 * Anonymous chat session id. It is the Langfuse session and owns the story
 * versions. It is saved with the chat, so a refresh or a new visit keeps it;
 * "new story" starts a new one.
 */
let sessionId: string | undefined;

const CHAT_KEY = "parashonet.chat";
/** Key used before the chat was saved; removed on load. */
const OLD_SESSION_KEY = "parashonet.sessionId";
/** A saved chat is dropped 7 days after its last change. */
export const CHAT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type SavedChat = { sessionId: string; savedAt: number; state: unknown };

export function getSessionId(): string {
  return (sessionId ??= crypto.randomUUID());
}

/** Starts a new session and forgets the saved chat. */
export function startNewSession(): void {
  sessionId = crypto.randomUUID();
  try {
    window.localStorage.removeItem(CHAT_KEY);
  } catch (error) {
    logError("Could not clear the saved chat", { error });
  }
}

/** Loads the saved chat and its session id, or null when there is none or it expired. */
export function loadChat(now = Date.now()): FlowState | null {
  try {
    window.localStorage.removeItem(OLD_SESSION_KEY);
    const raw = window.localStorage.getItem(CHAT_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<SavedChat>;
    const state = resumeState(saved.state);
    const fresh = typeof saved.savedAt === "number" && now - saved.savedAt <= CHAT_TTL_MS;
    if (!state || !fresh || typeof saved.sessionId !== "string" || !saved.sessionId) {
      window.localStorage.removeItem(CHAT_KEY);
      return null;
    }
    sessionId = saved.sessionId;
    return state;
  } catch (error) {
    logError("Could not restore the saved chat", { error });
    return null;
  }
}

let saveFailed = false;

/** Saves the chat with the current session id. Logs only the first failure (e.g. storage blocked). */
export function saveChat(state: FlowState, now = Date.now()): void {
  try {
    const saved: SavedChat = { sessionId: getSessionId(), savedAt: now, state };
    window.localStorage.setItem(CHAT_KEY, JSON.stringify(saved));
  } catch (error) {
    if (!saveFailed) logError("Could not save the chat; it will not survive a refresh", { error });
    saveFailed = true;
  }
}
