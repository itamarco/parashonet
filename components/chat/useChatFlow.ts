"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import type { Age } from "@/lib/cache";
import {
  ageChangeRequest,
  flowReducer,
  initialState,
  isBlank,
  sendAction,
  storyToText,
  viewedVersion,
  type FlowAction,
  type FlowState,
  type StoryVersionView,
} from "@/lib/flow";
import type { Idea } from "@/lib/llm/schemas";
import type { Topic } from "@/lib/topics";
import { postJson } from "./api";
import { getSessionId, loadChat, saveChat, startNewSession } from "./session";
import { trackChat } from "./trackChat";
import { fetchLogged } from "@/lib/clientRequest";
import { logError } from "@/lib/logger";

type IdeasResponse = { topic: Topic; ideas: Idea[] };

const COPIED_MS = 1600;

/** Copies text, falling back to a hidden textarea where the Clipboard API is unavailable. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    logError("Clipboard API copy failed; trying the clipboard fallback", { error });
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (error) {
      logError("Clipboard fallback failed", { error });
      ok = false;
    }
    area.remove();
    if (!ok) logError("Browser did not copy the story to the clipboard");
    return ok;
  }
}

export function useChatFlow() {
  const [state, dispatch] = useReducer(flowReducer, undefined, () => initialState());
  const ref = useRef<FlowState>(state);
  useEffect(() => {
    ref.current = state;
  }, [state]);

  /** Applies an action now (so the ref is current for the request) and reports whether it changed state. */
  const apply = useCallback((action: FlowAction): FlowState | null => {
    const before = ref.current;
    const after = flowReducer(before, action);
    if (after === before) return null;
    ref.current = after;
    dispatch(action);
    return after;
  }, []);

  // The chat survives a refresh or a new visit (up to 7 days). Restored after mount so the server HTML matches.
  const saved = useRef<FlowState | null>(null);
  useEffect(() => {
    const restored = loadChat();
    if (!restored) return;
    saved.current = restored;
    if (apply({ type: "restore", state: restored })) trackChat("Chat Restored", restored, { step: restored.step });
  }, [apply]);
  useEffect(() => {
    if (state === saved.current || isBlank(state)) return;
    saved.current = state;
    saveChat(state);
  }, [state]);

  // Age-change message from /admin (database only). Loaded on mount; a failed load is retried on the next age change.
  const ageMessage = useRef<Promise<string | null> | null>(null);
  const loadAgeMessage = useCallback((): Promise<string | null> => {
    ageMessage.current ??= fetchLogged("/api/chat-settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ageChangeMessage?: unknown } | null) =>
        typeof data?.ageChangeMessage === "string" && data.ageChangeMessage.trim() ? data.ageChangeMessage : null,
      )
      .catch((error) => {
        logError("Loading chat settings failed", { error });
        return null;
      })
      .then((message) => {
        if (!message) ageMessage.current = null;
        return message;
      });
    return ageMessage.current;
  }, []);
  useEffect(() => {
    void loadAgeMessage();
  }, [loadAgeMessage]);

  const submitTopic = useCallback(
    async (text: string) => {
      const s = apply({ type: "submitTopic", text });
      if (!s) return;
      trackChat("Topic Submitted", s);
      const res = await postJson<IdeasResponse>("/api/ideas", { topic: s.topicText, age: s.age });
      const after = apply(
        res.ok
          ? { type: "ideasLoaded", run: s.run, topic: res.data.topic, ideas: res.data.ideas }
          : { type: "ideasFailed", run: s.run, message: res.error },
      );
      if (after) trackChat(res.ok ? "Ideas Shown" : "Ideas Failed", after);
    },
    [apply],
  );

  const pickIdea = useCallback(
    async (title: string) => {
      const s = apply({ type: "pickIdea", title });
      if (!s) return;
      trackChat("Idea Picked", s, { source: s.ideas.some((idea) => idea.title === s.choice) ? "card" : "own" });
      // Title only: the server takes the description from its own cached idea set.
      const res = await postJson<StoryVersionView>("/api/story", {
        topic: s.topicText,
        idea: { title: s.choice },
        age: s.age,
        sessionId: getSessionId(),
      });
      const after = apply(
        res.ok
          ? {
              type: "storyLoaded",
              run: s.run,
              version: { versionId: res.data.versionId, version: res.data.version, story: res.data.story },
            }
          : { type: "storyFailed", run: s.run, message: res.error },
      );
      if (after) trackChat(res.ok ? "Story Created" : "Story Failed", after);
    },
    [apply],
  );

  const requestRevision = useCallback(
    async (text: string, kind: "text" | "age" = "text") => {
      const s = apply({ type: "requestRevision", text });
      if (!s || !s.current) return;
      trackChat("Revision Requested", s, { kind, from_version: s.current.version });
      const id = s.revisions[s.revisions.length - 1].id;
      const res = await postJson<StoryVersionView>("/api/revise", {
        versionId: s.current.versionId,
        request: s.revisions[s.revisions.length - 1].text,
        age: s.age,
        sessionId: getSessionId(),
      });
      const after = apply(
        res.ok
          ? {
              type: "revisionLoaded",
              run: s.run,
              id,
              version: { versionId: res.data.versionId, version: res.data.version, story: res.data.story },
            }
          : { type: "revisionFailed", run: s.run, id, message: res.error },
      );
      if (after) {
        trackChat(res.ok ? "Revision Created" : "Revision Failed", after, {
          kind,
          ...(res.ok ? { version: res.data.version } : {}),
        });
      }
    },
    [apply],
  );

  /** After the story is written, a new age is sent as a change request ("התאם את התוכן לגילאי …"). */
  const setAge = useCallback(
    (age: Age) => {
      const s = apply({ type: "setAge", age });
      if (s?.step !== "story") return;
      void loadAgeMessage().then((message) => {
        if (message) void requestRevision(ageChangeRequest(message, age), "age");
        else logError("Age-change message is unavailable; the story was not revised");
      });
    },
    [apply, requestRevision, loadAgeMessage],
  );

  /** Composer and chips: the same text means a topic, an idea or a change depending on the step. */
  const send = useCallback(
    (text: string) => {
      const action = sendAction(ref.current, text);
      if (!action) return;
      if (action.type === "submitTopic") void submitTopic(text);
      else if (action.type === "pickIdea") void pickIdea(text);
      else if (action.type === "requestRevision") void requestRevision(text);
    },
    [submitTopic, pickIdea, requestRevision],
  );

  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const copy = useCallback(async () => {
    const viewed = viewedVersion(ref.current);
    if (!viewed) return;
    if (!(await copyText(storyToText(viewed.story)))) return;
    apply({ type: "setCopied", copied: true });
    trackChat("Story Copied", ref.current, { version: viewed.version });
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => apply({ type: "setCopied", copied: false }), COPIED_MS);
  }, [apply]);
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  return {
    state,
    send,
    pickIdea: (title: string) => void pickIdea(title),
    copy: () => void copy(),
    setAge,
    showVersion: (index: number) => apply({ type: "showVersion", index }),
    reset: () => {
      const before = ref.current;
      if (!isBlank(before)) trackChat("New Story Started", before, { from_step: before.step });
      startNewSession();
      apply({ type: "reset" });
    },
    openSheet: () => {
      if (apply({ type: "openSheet" })) trackChat("Export Sheet Opened", ref.current);
    },
    closeSheet: () => apply({ type: "closeSheet" }),
  };
}

export type ChatFlow = ReturnType<typeof useChatFlow>;
