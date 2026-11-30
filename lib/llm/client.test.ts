import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { MockLanguageModelV4 } from "ai/test";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MAX_OUTPUT_TOKENS, generateIdeas, generateStory, isMockMode, modelName, reviseStory } from "./client";
import { SAMPLE_IDEAS, SAMPLE_SHORT_PARAGRAPHS, SAMPLE_STORY } from "./mock";
import { seededPrompts } from "@/tests/db";
import type { PromptTemplates } from "./prompts";
import { IdeasSchema, MAX_PARAGRAPHS, StorySchema } from "./schemas";

// Prompts come from Redis; these tests use the default ones a seeded store starts with.
vi.mock("@/db", () => ({ getDb: async () => ({}) }));
const seeded = vi.hoisted(() => ({ prompts: undefined as unknown as PromptTemplates }));
vi.mock("./promptStore", () => ({ loadPrompts: vi.fn(async () => seeded.prompts) }));
beforeAll(async () => {
  seeded.prompts = await seededPrompts();
});

const topic = { kind: "parsha", key: "parsha:Vayishlach", label: "וישלח" } as const;
const idea = { title: "המתנה של יעקב", description: "שלום בין אחים" };

/** A fake model that returns `body` as JSON text and records the prompts and token caps it got. */
function fakeModel(body: unknown) {
  const calls: unknown[] = [];
  const caps: (number | undefined)[] = [];
  const model = new MockLanguageModelV4({
    doGenerate: async (options) => {
      calls.push(options.prompt);
      caps.push(options.maxOutputTokens);
      return {
        content: [{ type: "text", text: JSON.stringify(body) }],
        finishReason: { unified: "stop", raw: undefined },
        usage: {
          inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
          outputTokens: { total: 20, text: 20, reasoning: undefined },
        },
        warnings: [],
      };
    },
  });
  return { model, calls, caps };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("mock mode (LLM_MOCK=1)", () => {
  it("returns the schema-valid וישלח sample without any network call", async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error("network not allowed")));
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("LLM_MOCK", "1");
    vi.stubEnv("AI_GATEWAY_API_KEY", "");

    const ideas = await generateIdeas(topic, "6-8");
    const story = await generateStory(topic, idea, "6-8");
    const revised = await reviseStory(story, "קצר יותר", "6-8");

    expect(IdeasSchema.parse(ideas)).toEqual(SAMPLE_IDEAS);
    expect(StorySchema.parse(story)).toEqual(SAMPLE_STORY);
    expect(StorySchema.parse(revised).paragraphs).toEqual(SAMPLE_SHORT_PARAGRAPHS);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(modelName()).toBe("mock");
  });

  it("returns copies, so callers cannot change the sample", async () => {
    vi.stubEnv("LLM_MOCK", "1");
    const story = await generateStory(topic, idea, "6-8");
    story.paragraphs.push("x");
    expect((await generateStory(topic, idea, "6-8")).paragraphs).toEqual(SAMPLE_STORY.paragraphs);
  });

  it("makes each other revision visibly different without growing the story", async () => {
    vi.stubEnv("LLM_MOCK", "1");
    const v2 = await reviseStory(SAMPLE_STORY, "עם יותר הומור", "6-8");
    const v3 = await reviseStory(v2, "להוסיף דמות של ילדה", "6-8");
    expect(v2.paragraphs.at(-1)).toContain("עם יותר הומור");
    expect(v3.paragraphs).toHaveLength(SAMPLE_STORY.paragraphs.length + 1);
    expect(v3.paragraphs.at(-1)).toContain("להוסיף דמות של ילדה");
    expect(StorySchema.safeParse(v3).success).toBe(true);
  });

  it("keeps a revised 10-paragraph story within the paragraph limit", async () => {
    vi.stubEnv("LLM_MOCK", "1");
    const long = { ...SAMPLE_STORY, paragraphs: Array.from({ length: MAX_PARAGRAPHS }, (_, i) => `פסקה ${i + 1}`) };
    expect(StorySchema.safeParse(long).success).toBe(true);

    const revised = await reviseStory(long, "עם יותר הומור", "6-8");

    expect(StorySchema.safeParse(revised).success).toBe(true);
    expect(revised.paragraphs).toHaveLength(MAX_PARAGRAPHS);
    expect(revised.paragraphs.at(-1)).toContain("עם יותר הומור");
    expect(revised.paragraphs.slice(0, -1)).toEqual(long.paragraphs.slice(0, MAX_PARAGRAPHS - 1));
  });
});

describe("model mode", () => {
  it("reads the model id from LLM_MODEL, with no default", () => {
    vi.stubEnv("LLM_MOCK", "");
    vi.stubEnv("LLM_MODEL", "");
    expect(isMockMode()).toBe(false);
    expect(() => modelName()).toThrow("LLM_MODEL is not set");
    vi.stubEnv("LLM_MODEL", "  ");
    expect(() => modelName()).toThrow("LLM_MODEL is not set");
    vi.stubEnv("LLM_MODEL", "google/gemini-2.5-flash");
    expect(modelName()).toBe("google/gemini-2.5-flash");
  });

  it("fails clearly, before any network call, when LLM_MODEL is missing", async () => {
    vi.stubEnv("LLM_MOCK", "");
    vi.stubEnv("LLM_MODEL", "");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect(generateIdeas(topic, "6-8")).rejects.toThrow("LLM_MODEL is not set");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("generateIdeas sends the prompt and returns three valid ideas", async () => {
    vi.stubEnv("LLM_MOCK", "");
    const four = { ideas: [...SAMPLE_IDEAS.ideas, { title: "עוד", description: "עוד רעיון", icon: "star" }] };
    const { model, calls } = fakeModel(four);

    const ideas = await generateIdeas(topic, "3-5", { model });

    expect(IdeasSchema.parse(ideas)).toEqual(SAMPLE_IDEAS);
    expect(calls).toHaveLength(1);
    const sent = JSON.stringify(calls[0]);
    expect(sent).toContain(JSON.stringify(seeded.prompts.system.slice(0, 40)).slice(1, -1));
    expect(sent).toContain("פרשת וישלח");
    expect(sent).toContain("גיל 3–5");
  });

  it("generateStory and reviseStory return valid stories", async () => {
    vi.stubEnv("LLM_MOCK", "");
    const { model, calls } = fakeModel(SAMPLE_STORY);

    expect(StorySchema.parse(await generateStory(topic, idea, "6-8", { model }))).toEqual(SAMPLE_STORY);
    expect(StorySchema.parse(await reviseStory(SAMPLE_STORY, "עם יותר הומור", "6-8", { model }))).toEqual(
      SAMPLE_STORY,
    );
    expect(JSON.stringify(calls[1])).toContain("עם יותר הומור");
  });

  it("sends the admin-edited prompts from the store to the model", async () => {
    vi.stubEnv("LLM_MOCK", "");
    const { loadPrompts } = await import("./promptStore");
    vi.mocked(loadPrompts).mockResolvedValueOnce({
      ...seeded.prompts,
      system: "CUSTOM SYSTEM",
      ideas: "CUSTOM IDEAS {{topic}}",
    });
    const { model, calls } = fakeModel(SAMPLE_IDEAS);
    await generateIdeas(topic, "6-8", { model });
    const sent = JSON.stringify(calls[0]);
    expect(sent).toContain("CUSTOM SYSTEM");
    expect(sent).toContain("CUSTOM IDEAS פרשת וישלח");
  });

  it("leaves room for reasoning tokens in the output cap", async () => {
    vi.stubEnv("LLM_MOCK", "");
    const ideas = fakeModel(SAMPLE_IDEAS);
    await generateIdeas(topic, "6-8", { model: ideas.model });
    const story = fakeModel(SAMPLE_STORY);
    await generateStory(topic, idea, "6-8", { model: story.model });
    await reviseStory(SAMPLE_STORY, "קצר", "6-8", { model: story.model });

    // A real Gemini 2.5 Flash ideas call used ~1200 tokens including reasoning.
    expect(ideas.caps).toEqual([MAX_OUTPUT_TOKENS.ideas]);
    expect(MAX_OUTPUT_TOKENS.ideas).toBeGreaterThanOrEqual(4000);
    expect(story.caps).toEqual([MAX_OUTPUT_TOKENS.story, MAX_OUTPUT_TOKENS.story]);
    expect(MAX_OUTPUT_TOKENS.story).toBeGreaterThanOrEqual(8000);
  });

  it("throws when the model output is not valid", async () => {
    vi.stubEnv("LLM_MOCK", "");
    const { model } = fakeModel({ ideas: [SAMPLE_IDEAS.ideas[0]] });
    await expect(generateIdeas(topic, "6-8", { model })).rejects.toThrow();

    const { model: bad } = fakeModel({ title: "x" });
    await expect(generateStory(topic, idea, "6-8", { model: bad })).rejects.toThrow();
  });
});

describe("provider isolation", () => {
  it("only lib/llm/client.ts picks the provider", () => {
    const root = fileURLToPath(new URL("../..", import.meta.url));
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        if (["node_modules", ".next", ".git", "docs"].includes(name)) continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(name) && !name.includes(".test.")) {
          const src = readFileSync(path, "utf8");
          if (/from "@ai-sdk\/|\bgateway\(|from "ai"/.test(src)) offenders.push(relative(root, path));
        }
      }
    };
    walk(root);
    expect(offenders).toEqual(["lib/llm/client.ts"]);
  });
});
