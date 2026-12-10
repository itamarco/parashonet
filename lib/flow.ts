import type { Age } from "@/lib/cache";
import type { Idea, Story } from "@/lib/llm/schemas";
import type { Topic } from "@/lib/topics";

/**
 * Chat state machine for the mobile flow:
 * topic → ideas → story → change requests. Pure, so it is easy to test; the
 * React hook in components/chat/useChatFlow.ts runs the API calls.
 */

export const AGE_ORDER: readonly Age[] = ["3-5", "6-8", "9-12"];
export const AGE_LABEL: Record<Age, string> = { "3-5": "3–5", "6-8": "6–8", "9-12": "9–12" };
export const DEFAULT_AGE: Age = "6-8";

/** The age-change request for `age` from the /admin template, e.g. "התאם את התוכן לגילאי 9–12". */
export function ageChangeRequest(template: string, age: Age): string {
  return template.replaceAll("{{age}}", AGE_LABEL[age]).trim();
}

export type Step = "topic" | "ideas" | "writing" | "story";

export type StoryVersionView = { versionId: string; version: number; story: Story };

export type Revision = {
  id: number;
  text: string;
  status: "pending" | "done" | "error";
  /** Bot reply once done, or the error message. */
  reply: string;
};

export type FlowState = {
  /** Increments on reset so late API responses from an old run are ignored. */
  run: number;
  step: Step;
  age: Age;
  /** What the parent typed or tapped for the topic. */
  topicText: string;
  topic: Topic | null;
  ideas: Idea[];
  /** Title of the chosen idea (a card or the parent's own idea). */
  choice: string;
  loading: boolean;
  /** Error from the last topic/idea request, shown as a bot bubble. */
  error: string | null;
  /** Latest version; change requests always revise this one. */
  current: StoryVersionView | null;
  /** Every version of this story, oldest first (desktop history). */
  versions: StoryVersionView[];
  /** Index in `versions` of the version on screen. */
  viewIndex: number;
  revisions: Revision[];
  sheetOpen: boolean;
  copied: boolean;
};

export type FlowAction =
  | { type: "setAge"; age: Age }
  | { type: "reset" }
  | { type: "restore"; state: FlowState }
  | { type: "submitTopic"; text: string }
  | { type: "ideasLoaded"; run: number; topic: Topic; ideas: Idea[] }
  | { type: "ideasFailed"; run: number; message: string }
  | { type: "pickIdea"; title: string }
  | { type: "storyLoaded"; run: number; version: StoryVersionView }
  | { type: "storyFailed"; run: number; message: string }
  | { type: "requestRevision"; text: string }
  | { type: "revisionLoaded"; run: number; id: number; version: StoryVersionView }
  | { type: "revisionFailed"; run: number; id: number; message: string }
  | { type: "showVersion"; index: number }
  | { type: "openSheet" }
  | { type: "closeSheet" }
  | { type: "setCopied"; copied: boolean };

export function initialState(age: Age = DEFAULT_AGE, run = 0): FlowState {
  return {
    run,
    step: "topic",
    age,
    topicText: "",
    topic: null,
    ideas: [],
    choice: "",
    loading: false,
    error: null,
    current: null,
    versions: [],
    viewIndex: 0,
    revisions: [],
    sheetOpen: false,
    copied: false,
  };
}

/** The age can change any time except while a request is running. */
export function canChangeAge(state: FlowState): boolean {
  return !state.loading && state.step !== "writing";
}

/** True before the parent has done anything; such a chat is not saved. */
export function isBlank(state: FlowState): boolean {
  return state.step === "topic" && !state.topicText && !state.error;
}

export const INTERRUPTED_MESSAGE = "הבקשה נקטעה כשהדף נטען מחדש. נסו שוב.";

const STEPS: readonly Step[] = ["topic", "ideas", "writing", "story"];

/**
 * Turns a chat saved before a refresh back into state. Requests that were
 * running are gone, so they become errors the parent can retry.
 * Returns null when `value` does not look like a saved chat.
 */
export function resumeState(value: unknown): FlowState | null {
  const s = value as FlowState | null;
  if (
    !s ||
    typeof s !== "object" ||
    !STEPS.includes(s.step) ||
    !AGE_ORDER.includes(s.age) ||
    !Array.isArray(s.ideas) ||
    !Array.isArray(s.versions) ||
    !Array.isArray(s.revisions)
  ) {
    return null;
  }
  const state: FlowState = { ...s, loading: false, sheetOpen: false, copied: false };
  if (s.step === "ideas" && s.loading) {
    return { ...state, step: "topic", error: INTERRUPTED_MESSAGE };
  }
  if (s.step === "writing") {
    return { ...state, step: "ideas", choice: "", error: INTERRUPTED_MESSAGE };
  }
  return {
    ...state,
    revisions: s.revisions.map((r) =>
      r.status === "pending" ? { ...r, status: "error", reply: INTERRUPTED_MESSAGE } : r,
    ),
  };
}

export function revisionReply(version: number): string {
  return `עדכנתי את הסיפור — זו גרסה ${version}. רוצים עוד שינוי?`;
}

export function flowReducer(state: FlowState, action: FlowAction): FlowState {
  // Responses from a previous run (before "+") are ignored.
  if ("run" in action && action.run !== state.run) return state;

  switch (action.type) {
    case "setAge":
      if (action.age === state.age || !canChangeAge(state)) return state;
      return { ...state, age: action.age };

    case "reset":
      return initialState(state.age, state.run + 1);

    case "restore":
      return action.state;

    case "submitTopic": {
      const text = action.text.trim();
      if (!text || state.loading || state.step !== "topic") return state;
      return { ...state, step: "ideas", topicText: text, loading: true, error: null };
    }

    case "ideasLoaded":
      return { ...state, topic: action.topic, ideas: action.ideas, loading: false };

    case "ideasFailed":
      return { ...state, step: "topic", loading: false, error: action.message };

    case "pickIdea": {
      const title = action.title.trim();
      if (!title || state.loading || state.step !== "ideas") return state;
      return { ...state, step: "writing", choice: title, loading: true, error: null };
    }

    case "storyLoaded":
      return { ...state, step: "story", loading: false, current: action.version, versions: [action.version], viewIndex: 0 };

    case "storyFailed":
      return { ...state, step: "ideas", choice: "", loading: false, error: action.message };

    case "requestRevision": {
      const text = action.text.trim();
      if (!text || state.loading || state.step !== "story") return state;
      const id = state.revisions.length + 1;
      return {
        ...state,
        loading: true,
        revisions: [...state.revisions, { id, text, status: "pending", reply: "" }],
      };
    }

    case "revisionLoaded":
      return {
        ...state,
        loading: false,
        current: action.version,
        versions: [...state.versions, action.version],
        viewIndex: state.versions.length,
        revisions: state.revisions.map((r) =>
          r.id === action.id ? { ...r, status: "done", reply: revisionReply(action.version.version) } : r,
        ),
      };

    case "revisionFailed":
      return {
        ...state,
        loading: false,
        revisions: state.revisions.map((r) =>
          r.id === action.id ? { ...r, status: "error", reply: action.message } : r,
        ),
      };

    case "showVersion": {
      const index = Math.min(Math.max(action.index, 0), state.versions.length - 1);
      if (index < 0 || index === state.viewIndex) return state;
      return { ...state, viewIndex: index, copied: false };
    }

    case "openSheet":
      return state.current ? { ...state, sheetOpen: true } : state;

    case "closeSheet":
      return { ...state, sheetOpen: false };

    case "setCopied":
      return { ...state, copied: action.copied };
  }
}

// Selectors -------------------------------------------------------------------

/** The version on screen: the latest unless the parent went back in the history. */
export function viewedVersion(state: FlowState): StoryVersionView | null {
  return state.versions[state.viewIndex] ?? state.current;
}

/** "גרסה n מתוך m" for the version on screen. */
export function versionCounter(state: FlowState): string {
  const viewed = viewedVersion(state);
  return viewed ? `גרסה ${viewed.version} מתוך ${state.versions.length}` : "";
}

/** `id` gives a chip a stable test id when its label changes (the weekly chip). */
export type Chip = { label: string; value: string; id?: string };

export const REVISION_CHIPS: readonly string[] = ["קצר יותר", "עם יותר דיאלוג", "להוסיף דמות של ילדה", "עם יותר הומור"];
export const START_TOPICS: readonly string[] = ["חנוכה", "כיבוד הורים", "ט״ו בשבט"];

/** Chip for this week's portion (or the holiday that replaces it), e.g. "פרשת השבוע — וישלח". */
export function weeklyChip(weekly: Topic): Chip {
  return weekly.kind === "parsha"
    ? { id: "weekly", label: `פרשת השבוע — ${weekly.label}`, value: `פרשת ${weekly.label}` }
    : { id: "weekly", label: weekly.label, value: weekly.label };
}

/** Quick replies for the current step. None while choosing an idea or waiting. */
export function chipsFor(state: FlowState, weekly: Topic | null): Chip[] {
  if (state.loading) return [];
  if (state.step === "topic") {
    const start = START_TOPICS.map((t) => ({ label: t, value: t }));
    if (!weekly) return start;
    const first = weeklyChip(weekly);
    // In a holiday week the weekly chip may name a start topic; show it once.
    return [first, ...start.filter((c) => c.value !== first.value)];
  }
  if (state.step === "story") return REVISION_CHIPS.map((t) => ({ label: t, value: t }));
  return [];
}

export function placeholderFor(state: FlowState): string {
  switch (state.step) {
    case "topic":
      return "פרשה, חג או נושא…";
    case "ideas":
      return "או כתבו רעיון משלכם…";
    case "writing":
      return "כותבים…";
    case "story":
      return "מה לשנות בסיפור?";
  }
}

export function loadingTextFor(state: FlowState): string {
  if (state.step === "ideas") return "חושבים על רעיונות…";
  if (state.step === "writing") return "כותבים את הסיפור…";
  return "מעדכנים את הסיפור…";
}

/** Composer text maps to a different action per step. */
export function sendAction(state: FlowState, text: string): FlowAction | null {
  if (state.step === "topic") return { type: "submitTopic", text };
  if (state.step === "ideas") return { type: "pickIdea", title: text };
  if (state.step === "story") return { type: "requestRevision", text };
  return null;
}

/** Display name for the topic tag on the story card. */
export function topicTag(state: FlowState): string {
  const t = state.topic;
  if (!t) return state.topicText;
  return t.kind === "parsha" ? `פרשת ${t.label}` : t.label;
}

/** Plain text for copy: title, paragraphs, then activities. */
export function storyToText(story: Story): string {
  const activities = story.activities.map((a) => `• ${a.title}: ${a.text}`).join("\n");
  return `${story.title}\n\n${story.paragraphs.join("\n\n")}\n\nבואו נשחק!\n${activities}\n`;
}
