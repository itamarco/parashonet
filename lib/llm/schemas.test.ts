import { describe, expect, it } from "vitest";
import { z } from "zod";
import { SAMPLE_IDEAS, SAMPLE_STORY } from "./mock";
import {
  IdeasOutputSchema,
  IdeasSchema,
  StoryOutputSchema,
  StorySchema,
  toIdeas,
  toStory,
  type Idea,
} from "./schemas";

const idea = (title: string): Idea => ({ title, description: "תיאור", icon: "star" });

describe("strict schemas", () => {
  it("accept the וישלח sample", () => {
    expect(IdeasSchema.parse(SAMPLE_IDEAS)).toEqual(SAMPLE_IDEAS);
    expect(StorySchema.parse(SAMPLE_STORY)).toEqual(SAMPLE_STORY);
  });

  it("reject wrong counts, empty text and unknown enums", () => {
    expect(IdeasSchema.safeParse({ ideas: [idea("א"), idea("ב")] }).success).toBe(false);
    expect(StorySchema.safeParse({ ...SAMPLE_STORY, activities: SAMPLE_STORY.activities.slice(0, 2) }).success).toBe(
      false,
    );
    expect(StorySchema.safeParse({ ...SAMPLE_STORY, title: "  " }).success).toBe(false);
    expect(IdeasSchema.safeParse({ ideas: [idea("א"), idea("ב"), { ...idea("ג"), icon: "rocket" }] }).success).toBe(
      false,
    );
  });
});

describe("model output schemas", () => {
  it("contain no length limits that provider structured output rejects", () => {
    for (const schema of [IdeasOutputSchema, StoryOutputSchema]) {
      const json = JSON.stringify(z.toJSONSchema(schema));
      expect(json).not.toMatch(/minItems|maxItems|minLength|maxLength/);
    }
  });
});

describe("toIdeas / toStory", () => {
  it("keep the first three ideas", () => {
    const out = toIdeas({ ideas: [idea("א"), idea("ב"), idea("ג"), idea("ד")] });
    expect(out.ideas.map((i) => i.title)).toEqual(["א", "ב", "ג"]);
  });

  it("throw when the model returns fewer than three ideas", () => {
    expect(() => toIdeas({ ideas: [idea("א")] })).toThrow();
  });

  it("accept a long story with questions in their own paragraphs", () => {
    const paragraphs = Array.from({ length: 18 }, (_, i) => `פסקה ${i + 1}`);
    const out = toStory({ ...SAMPLE_STORY, paragraphs });
    expect(out.paragraphs).toHaveLength(18);
  });

  it("do not ask the model for a fixed small paragraph count", () => {
    const json = JSON.stringify(z.toJSONSchema(StoryOutputSchema));
    expect(json).not.toMatch(/3–6|קצרות/);
  });

  it("drop empty paragraphs, trim text and keep three activities", () => {
    const out = toStory({
      title: " כותרת ",
      paragraphs: ["פסקה", "  ", ""],
      activities: [...SAMPLE_STORY.activities, SAMPLE_STORY.activities[0]],
    });
    expect(out.title).toBe("כותרת");
    expect(out.paragraphs).toEqual(["פסקה"]);
    expect(out.activities).toHaveLength(3);
  });
});
