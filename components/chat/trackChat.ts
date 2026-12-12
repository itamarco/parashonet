import { track, type AnalyticsEvent } from "@/lib/analytics";
import type { FlowState } from "@/lib/flow";
import { getSessionId } from "./session";

/**
 * Tracks a chat event with the chat session (same id as Langfuse), age and topic.
 * Free-text topics send only their kind, never the text the parent typed.
 */
export function trackChat(
  event: AnalyticsEvent,
  state: Pick<FlowState, "age" | "topic">,
  props: Record<string, string | number | boolean | null> = {},
): void {
  const { topic } = state;
  track(event, {
    chat_session: getSessionId(),
    age: state.age,
    topic_kind: topic?.kind ?? null,
    topic: topic && topic.kind !== "free" ? topic.key : null,
    ...props,
  });
}
