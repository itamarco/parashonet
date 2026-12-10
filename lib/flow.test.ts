import { describe, expect, it } from "vitest";
import { SAMPLE_IDEAS, SAMPLE_STORY } from "@/lib/llm/mock";
import type { Topic } from "@/lib/topics";
import {
  ageChangeRequest,
  canChangeAge,
  chipsFor,
  flowReducer,
  initialState,
  INTERRUPTED_MESSAGE,
  isBlank,
  loadingTextFor,
  resumeState,
  placeholderFor,
  REVISION_CHIPS,
  sendAction,
  storyToText,
  topicTag,
  weeklyChip,
  versionCounter,
  viewedVersion,
  type FlowAction,
  type FlowState,
} from "./flow";

const weekly: Topic = { kind: "parsha", key: "parsha:Vayishlach", label: "וישלח" };
const v = (version: number) => ({ versionId: `id-${version}`, version, story: SAMPLE_STORY });

function run(...actions: FlowAction[]): FlowState {
  return actions.reduce(flowReducer, initialState());
}

const toStory: FlowAction[] = [
  { type: "submitTopic", text: "פרשת וישלח" },
  { type: "ideasLoaded", run: 0, topic: weekly, ideas: SAMPLE_IDEAS.ideas },
  { type: "pickIdea", title: "המתנה של יעקב" },
  { type: "storyLoaded", run: 0, version: v(1) },
];

describe("flowReducer", () => {
  it("walks topic → ideas → writing → story", () => {
    let s = initialState();
    expect(s).toMatchObject({ step: "topic", age: "6-8", loading: false });
    s = flowReducer(s, toStory[0]);
    expect(s).toMatchObject({ step: "ideas", loading: true, topicText: "פרשת וישלח" });
    s = flowReducer(s, toStory[1]);
    expect(s).toMatchObject({ step: "ideas", loading: false, topic: weekly });
    s = flowReducer(s, toStory[2]);
    expect(s).toMatchObject({ step: "writing", loading: true, choice: "המתנה של יעקב" });
    s = flowReducer(s, toStory[3]);
    expect(s).toMatchObject({ step: "story", loading: false, current: v(1) });
  });

  it("ignores blank input and input while loading", () => {
    const start = initialState();
    expect(flowReducer(start, { type: "submitTopic", text: "  " })).toBe(start);
    const loading = flowReducer(start, { type: "submitTopic", text: "חנוכה" });
    expect(flowReducer(loading, { type: "submitTopic", text: "פורים" })).toBe(loading);
    expect(flowReducer(loading, { type: "pickIdea", title: "x" })).toBe(loading);
  });

  it("adds a pending revision, then version n+1 with a reply", () => {
    let s = run(...toStory, { type: "requestRevision", text: "קצר יותר" });
    expect(s.loading).toBe(true);
    expect(s.revisions).toEqual([{ id: 1, text: "קצר יותר", status: "pending", reply: "" }]);
    s = flowReducer(s, { type: "revisionLoaded", run: 0, id: 1, version: v(2) });
    expect(s.current?.version).toBe(2);
    expect(s.revisions[0]).toMatchObject({ status: "done", reply: expect.stringContaining("גרסה 2") });
  });

  it("returns to the previous step with an error message on failure", () => {
    const failedIdeas = run(toStory[0], { type: "ideasFailed", run: 0, message: "שגיאה" });
    expect(failedIdeas).toMatchObject({ step: "topic", loading: false, error: "שגיאה" });

    const failedStory = run(toStory[0], toStory[1], toStory[2], { type: "storyFailed", run: 0, message: "אוי" });
    expect(failedStory).toMatchObject({ step: "ideas", choice: "", error: "אוי" });

    const failedRevision = run(...toStory, { type: "requestRevision", text: "x" }, {
      type: "revisionFailed",
      run: 0,
      id: 1,
      message: "לא הצלחתי",
    });
    expect(failedRevision.revisions[0]).toMatchObject({ status: "error", reply: "לא הצלחתי" });
    expect(failedRevision.current?.version).toBe(1);
  });

  it("sets the age except while a request is running", () => {
    expect(run({ type: "setAge", age: "9-12" }).age).toBe("9-12");
    const same = initialState();
    expect(flowReducer(same, { type: "setAge", age: "6-8" })).toBe(same);
    const waiting = run(toStory[0]);
    expect(canChangeAge(waiting)).toBe(false);
    expect(flowReducer(waiting, { type: "setAge", age: "3-5" })).toBe(waiting);
    const writing = run(...toStory.slice(0, 3));
    expect(flowReducer(writing, { type: "setAge", age: "3-5" })).toBe(writing);
    expect(run(...toStory, { type: "setAge", age: "3-5" }).age).toBe("3-5");
  });

  it("builds the age-change request from the template", () => {
    expect(ageChangeRequest("התאם את התוכן לגילאי {{age}}", "9-12")).toBe("התאם את התוכן לגילאי 9–12");
    expect(ageChangeRequest("גיל {{age}}, גיל {{age}} ", "3-5")).toBe("גיל 3–5, גיל 3–5");
  });

  it("reset starts a new run, keeps the age, and ignores late responses from the old run", () => {
    let s = run({ type: "setAge", age: "9-12" }, toStory[0]);
    s = flowReducer(s, { type: "reset" });
    expect(s).toEqual(initialState("9-12", 1));
    const late = flowReducer(s, { type: "ideasLoaded", run: 0, topic: weekly, ideas: SAMPLE_IDEAS.ideas });
    expect(late).toBe(s);
  });

  it("opens the export sheet only when there is a story", () => {
    expect(run({ type: "openSheet" }).sheetOpen).toBe(false);
    const open = run(...toStory, { type: "openSheet" });
    expect(open.sheetOpen).toBe(true);
    expect(flowReducer(open, { type: "closeSheet" }).sheetOpen).toBe(false);
  });
});

describe("version history", () => {
  const twoVersions = [...toStory, { type: "requestRevision", text: "x" } as const, {
    type: "revisionLoaded",
    run: 0,
    id: 1,
    version: v(2),
  } as const];

  it("collects every version and shows the latest", () => {
    const s = run(...twoVersions);
    expect(s.versions.map((x) => x.version)).toEqual([1, 2]);
    expect(viewedVersion(s)?.version).toBe(2);
    expect(versionCounter(s)).toBe("גרסה 2 מתוך 2");
  });

  it("goes back and forward, staying inside the history", () => {
    let s = run(...twoVersions, { type: "showVersion", index: 0 });
    expect(viewedVersion(s)?.version).toBe(1);
    expect(versionCounter(s)).toBe("גרסה 1 מתוך 2");
    expect(flowReducer(s, { type: "showVersion", index: -1 })).toBe(s);
    s = flowReducer(s, { type: "showVersion", index: 5 });
    expect(viewedVersion(s)?.version).toBe(2);
  });

  it("jumps to the new version after a revision, even when viewing an old one", () => {
    const s = run(...twoVersions, { type: "showVersion", index: 0 }, { type: "requestRevision", text: "y" }, {
      type: "revisionLoaded",
      run: 0,
      id: 2,
      version: v(3),
    });
    expect(versionCounter(s)).toBe("גרסה 3 מתוך 3");
  });

  it("has no versions before the story", () => {
    expect(viewedVersion(initialState())).toBeNull();
    expect(versionCounter(initialState())).toBe("");
    const s = initialState();
    expect(flowReducer(s, { type: "showVersion", index: 0 })).toBe(s);
  });
});

describe("chips", () => {
  it("shows the weekly portion and start topics on the topic step", () => {
    const chips = chipsFor(initialState(), weekly);
    expect(chips[0]).toEqual({ id: "weekly", label: "פרשת השבוע — וישלח", value: "פרשת וישלח" });
    expect(chips.map((c) => c.label)).toContain("חנוכה");
    expect(chipsFor(initialState(), null)[0].label).toBe("חנוכה");
  });

  it("uses the holiday name when a holiday replaces the portion", () => {
    expect(weeklyChip({ kind: "holiday", key: "holiday:Pesach", label: "פסח" })).toEqual({
      id: "weekly",
      label: "פסח",
      value: "פסח",
    });
  });

  it("shows a holiday that is also a start topic only once, as the weekly chip", () => {
    const chips = chipsFor(initialState(), { kind: "holiday", key: "holiday:Chanukah", label: "חנוכה" });
    expect(chips.filter((c) => c.value === "חנוכה")).toEqual([{ id: "weekly", label: "חנוכה", value: "חנוכה" }]);
    expect(chips.map((c) => c.label)).toEqual(["חנוכה", "כיבוד הורים", "ט״ו בשבט"]);
  });

  it("hides chips while loading and while choosing an idea", () => {
    expect(chipsFor(run(toStory[0]), weekly)).toEqual([]);
    expect(chipsFor(run(toStory[0], toStory[1]), weekly)).toEqual([]);
    expect(chipsFor(run(toStory[0], toStory[1], toStory[2]), weekly)).toEqual([]);
  });

  it("shows change chips on the story step, but not while revising", () => {
    expect(chipsFor(run(...toStory), weekly).map((c) => c.label)).toEqual(REVISION_CHIPS);
    expect(chipsFor(run(...toStory, { type: "requestRevision", text: "x" }), weekly)).toEqual([]);
  });
});

describe("selectors", () => {
  it("maps composer text to the action for the step", () => {
    expect(sendAction(initialState(), "חנוכה")).toEqual({ type: "submitTopic", text: "חנוכה" });
    expect(sendAction(run(toStory[0], toStory[1]), "רעיון שלי")).toEqual({ type: "pickIdea", title: "רעיון שלי" });
    expect(sendAction(run(toStory[0], toStory[1], toStory[2]), "x")).toBeNull();
    expect(sendAction(run(...toStory), "קצר")).toEqual({ type: "requestRevision", text: "קצר" });
  });

  it("gives step-specific placeholders and loading text", () => {
    expect(placeholderFor(initialState())).toBe("פרשה, חג או נושא…");
    expect(placeholderFor(run(...toStory))).toBe("מה לשנות בסיפור?");
    expect(loadingTextFor(run(toStory[0]))).toBe("חושבים על רעיונות…");
    expect(loadingTextFor(run(toStory[0], toStory[1], toStory[2]))).toBe("כותבים את הסיפור…");
  });

  it("labels the topic tag", () => {
    expect(topicTag(run(...toStory))).toBe("פרשת וישלח");
    const free = run({ type: "submitTopic", text: "חברות" });
    expect(topicTag(free)).toBe("חברות");
  });

  it("formats the story as plain text for copying", () => {
    const text = storyToText(SAMPLE_STORY);
    expect(text.startsWith(`${SAMPLE_STORY.title}\n\n${SAMPLE_STORY.paragraphs[0]}`)).toBe(true);
    expect(text).toContain("בואו נשחק!");
    expect(text).toContain(`• ${SAMPLE_STORY.activities[2].title}: ${SAMPLE_STORY.activities[2].text}`);
  });
});

describe("resumeState", () => {
  it("rejects values that are not a saved chat", () => {
    expect(resumeState(null)).toBeNull();
    expect(resumeState("x")).toBeNull();
    expect(resumeState({ ...initialState(), step: "other" })).toBeNull();
    expect(resumeState({ ...initialState(), versions: undefined })).toBeNull();
  });

  it("keeps a finished story and closes the sheet", () => {
    const s = { ...run(...toStory), sheetOpen: true, copied: true };
    expect(resumeState(JSON.parse(JSON.stringify(s)))).toEqual({ ...s, sheetOpen: false, copied: false });
  });

  it("turns running requests into errors the parent can retry", () => {
    const ideas = resumeState(run(toStory[0]))!;
    expect(ideas).toMatchObject({ step: "topic", loading: false, error: INTERRUPTED_MESSAGE });

    const writing = resumeState(run(...toStory.slice(0, 3)))!;
    expect(writing).toMatchObject({ step: "ideas", choice: "", loading: false, error: INTERRUPTED_MESSAGE });
    expect(writing.ideas).toHaveLength(SAMPLE_IDEAS.ideas.length);

    const revising = resumeState(run(...toStory, { type: "requestRevision", text: "קצר יותר" }))!;
    expect(revising.loading).toBe(false);
    expect(revising.revisions).toEqual([{ id: 1, text: "קצר יותר", status: "error", reply: INTERRUPTED_MESSAGE }]);
  });

  it("restore replaces the state; a blank chat is not worth saving", () => {
    const saved = run(...toStory);
    expect(flowReducer(initialState(), { type: "restore", state: saved })).toBe(saved);
    expect(isBlank(initialState())).toBe(true);
    expect(isBlank(run(toStory[0]))).toBe(false);
  });
});
