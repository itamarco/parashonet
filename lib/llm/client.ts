import { gateway, generateText, Output, type LanguageModel } from "ai";
import type { z } from "zod";
import { getDb } from "@/db";
import type { Age } from "@/lib/cache";
import type { Topic } from "@/lib/topics";
import { traced } from "@/lib/tracing";
import { mockIdeas, mockRevise, mockStory } from "./mock";
import { ideasPrompt, revisePrompt, storyPrompt, type Prompt, type PromptTemplates } from "./prompts";
import { loadPrompts } from "./promptStore";
import {
  IdeasOutputSchema,
  StoryOutputSchema,
  toIdeas,
  toStory,
  type Idea,
  type Ideas,
  type Story,
} from "./schemas";

// ---------------------------------------------------------------------------
// Provider. This is the only place that knows which LLM provider is used.
//
// Default: Vercel AI Gateway. On Vercel it authenticates with the project's OIDC
// token automatically; locally set AI_GATEWAY_API_KEY (or run `vercel env pull`).
//
// To call Anthropic directly instead: `npm i @ai-sdk/anthropic`, set
// ANTHROPIC_API_KEY, and replace `createModel` with:
//   import { anthropic } from "@ai-sdk/anthropic";
//   // Gateway ids use dots ("anthropic/claude-sonnet-5.5"); the Anthropic API uses dashes.
//   const createModel = (id: string) => anthropic(id.replace(/^anthropic\//, "").replaceAll(".", "-"));
// ---------------------------------------------------------------------------


const createModel = (id: string): LanguageModel => gateway(id);

/**
 * Model id from LLM_MODEL (AI Gateway "provider/model", e.g. "google/gemini-2.5-flash").
 * Required: there is no default in code, so the model is chosen only by configuration.
 */
export function modelName(): string {
  if (isMockMode()) return "mock";
  const model = process.env.LLM_MODEL?.trim();
  if (!model) throw new Error("LLM_MODEL is not set");
  return model;
}

/** LLM_MOCK=1 returns the deterministic וישלח sample with no network calls. */
export function isMockMode(): boolean {
  return process.env.LLM_MOCK === "1";
}

// ---------------------------------------------------------------------------

export type LlmOptions = {
  /** Overrides the provider model (tests). */
  model?: LanguageModel;
  abortSignal?: AbortSignal;
  /** Prompt templates. Defaults to the ones in the database. */
  prompts?: PromptTemplates;
  /** Chat session id, used to group a story and its revisions in Langfuse. */
  sessionId?: string;
  /** Client IP, sent to Langfuse as the user id to filter traces and sessions by IP. */
  clientIp?: string;
};

async function templates(options: LlmOptions): Promise<PromptTemplates> {
  if (options.prompts) return options.prompts;
  return loadPrompts(await getDb());
}

const TIMEOUT_MS = 55_000; // routes have maxDuration = 60

/**
 * Output caps. Thinking models (e.g. Gemini 2.5 Flash) count hidden reasoning tokens
 * toward this cap: a set of ideas used ~950 reasoning + ~240 answer tokens, so a tight cap
 * cuts the JSON off mid-answer. The answers themselves are much smaller.
 */
export const MAX_OUTPUT_TOKENS = { ideas: 4000, story: 8000 } as const;

async function generate<T>(
  functionId: string,
  prompt: Prompt,
  schema: z.ZodType<T>,
  maxOutputTokens: number,
  options: LlmOptions,
): Promise<T> {
  const { output } = await generateText({
    model: options.model ?? createModel(modelName()),
    system: prompt.system,
    prompt: prompt.prompt,
    output: Output.object({ schema }),
    maxOutputTokens,
    maxRetries: 1,
    timeout: TIMEOUT_MS,
    abortSignal: options.abortSignal,
    telemetry: { functionId },
  });
  return output;
}

/** Three idea cards for a topic and age. */
export async function generateIdeas(topic: Topic, age: Age, options: LlmOptions = {}): Promise<Ideas> {
  if (isMockMode()) return mockIdeas();
  return traced(
    {
      name: "generate-ideas",
      input: { topic: topic.label, age },
      userId: options.clientIp,
      metadata: { age, topicKey: topic.key },
    },
    async () => {
      const prompt = ideasPrompt(topic, age, await templates(options));
      return toIdeas(await generate("generate-ideas", prompt, IdeasOutputSchema, MAX_OUTPUT_TOKENS.ideas, options));
    },
  );
}

/** A story with three activities for the chosen idea. */
export async function generateStory(
  topic: Topic,
  idea: Pick<Idea, "title" | "description">,
  age: Age,
  options: LlmOptions = {},
): Promise<Story> {
  if (isMockMode()) return mockStory();
  return traced(
    {
      name: "generate-story",
      input: { topic: topic.label, idea, age },
      sessionId: options.sessionId,
      userId: options.clientIp,
      metadata: { age, topicKey: topic.key },
    },
    async () => {
      const prompt = storyPrompt(topic, idea, age, await templates(options));
      return toStory(await generate("generate-story", prompt, StoryOutputSchema, MAX_OUTPUT_TOKENS.story, options));
    },
  );
}

/** A new version of `previous` that applies the parent's change request. */
export async function reviseStory(
  previous: Story,
  request: string,
  age: Age,
  options: LlmOptions = {},
): Promise<Story> {
  if (isMockMode()) return mockRevise(previous, request);
  return traced(
    {
      name: "revise-story",
      input: { request, age },
      sessionId: options.sessionId,
      userId: options.clientIp,
      metadata: { age },
    },
    async () => {
      const prompt = revisePrompt(previous, request, age, await templates(options));
      return toStory(await generate("revise-story", prompt, StoryOutputSchema, MAX_OUTPUT_TOKENS.story, options));
    },
  );
}
