import { describe, expect, it } from "vitest";
import { SAMPLE_STORY } from "./mock";
import {
  DEFAULT_PROMPTS,
  ideasPrompt,
  missingPlaceholders,
  renderTemplate,
  revisePrompt,
  storyPrompt,
  SYSTEM_PROMPT,
} from "./prompts";

const parsha = { kind: "parsha", key: "parsha:Noach", label: "נח" } as const;
const free = { kind: "free", key: "free:חברות", label: "חברות" } as const;

describe("prompts", () => {
  it("system prompt sets Hebrew, length, safety and faithfulness rules", () => {
    expect(SYSTEM_PROMPT).toContain("עברית");
    expect(SYSTEM_PROMPT).toContain("150");
    expect(SYSTEM_PROMPT).toContain("בטוח לילדים");
    expect(SYSTEM_PROMPT).toContain("נאמן למקור");
  });

  it("ideas prompt names the topic and age and includes the וישלח example", () => {
    const { system, prompt } = ideasPrompt(parsha, "3-5");
    expect(system).toBe(SYSTEM_PROMPT);
    expect(prompt).toContain("פרשת נח");
    expect(prompt).toContain("גיל 3–5");
    expect(prompt).toContain("המתנה של יעקב");
    expect(ideasPrompt(free, "9-12").prompt).toContain("הנושא: חברות");
  });

  it("story prompt includes the chosen idea and the sample story", () => {
    const { prompt } = storyPrompt(parsha, { title: "התיבה", description: "נח בונה תיבה" }, "6-8");
    expect(prompt).toContain("התיבה — נח בונה תיבה");
    expect(prompt).toContain("גיל 6–8");
    expect(prompt).toContain(SAMPLE_STORY.paragraphs[0]);
  });

  it("revise prompt includes the current story and the request", () => {
    const { prompt } = revisePrompt(SAMPLE_STORY, "  עם יותר הומור ", "9-12");
    expect(prompt).toContain(SAMPLE_STORY.title);
    expect(prompt).toContain('"""עם יותר הומור"""');
    expect(prompt).toContain("גיל 9–12");
  });

  it("uses custom templates when given", () => {
    const custom = { ...DEFAULT_PROMPTS, system: "S", story: "{{topic}} | {{idea}} | {{unknown}}" };
    const { system, prompt } = storyPrompt(parsha, { title: "התיבה", description: "" }, "6-8", custom);
    expect(system).toBe("S");
    expect(prompt).toBe("פרשת נח | התיבה | {{unknown}}");
  });
});

describe("renderTemplate", () => {
  it("does not expand placeholders that appear inside values", () => {
    expect(renderTemplate("[{{request}}] {{topic}}", { request: "{{topic}} $& $1", topic: "T" })).toBe(
      "[{{topic}} $& $1] T",
    );
  });
});

describe("missingPlaceholders", () => {
  it("passes the defaults", () => {
    expect(missingPlaceholders(DEFAULT_PROMPTS)).toEqual({});
  });

  it("lists required placeholders a template dropped", () => {
    expect(missingPlaceholders({ revise: "no story here {{request}}", system: "anything" })).toEqual({
      revise: ["story"],
    });
  });
});
