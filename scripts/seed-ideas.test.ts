import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ideaSetKey, saveIdeaSet, type Age } from "@/lib/cache";
import { weeklyChip } from "@/lib/flow";
import { SAMPLE_IDEAS } from "@/lib/llm/mock";
import { normaliseTopic, seedTopics, weeklyPortion, type Topic } from "@/lib/topics";
import { post, resetDb, state } from "@/tests/routes/harness";
import { seedIdeas, seedJobs } from "./seed-ideas";

vi.mock("@/db", () => ({
  getDb: () => {
    if (!state.db) throw new Error("test db not ready");
    return state.db;
  },
}));

vi.mock("@/lib/llm/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/llm/client")>();
  return { ...real, generateIdeas: vi.fn(real.generateIdeas) };
});

const llm = await import("@/lib/llm/client");
const ideasRoute = await import("@/app/api/ideas/route");

/** Fake generator that tags each idea with its topic, so rows are distinguishable. */
const fakeGenerate = vi.fn(async (topic: Topic, age: Age) => ({
  ideas: SAMPLE_IDEAS.ideas.map((i) => ({ ...i, description: `${topic.key} ${age}` })),
}));

beforeEach(async () => {
  vi.stubEnv("LLM_MOCK", "1");
  fakeGenerate.mockClear();
  vi.mocked(llm.generateIdeas).mockClear();
  await resetDb();
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await state.client?.close();
});

async function rowCount(): Promise<number> {
  const { rows } = await state.client!.query<{ n: number }>("select count(*)::int as n from idea_sets");
  return rows[0].n;
}

describe("seed topics", () => {
  it("covers 54 portions, 7 doubled readings and 13 holidays × 3 ages (about 200 rows)", () => {
    const topics = seedTopics();
    expect(topics.filter((t) => t.kind === "parsha")).toHaveLength(61);
    expect(topics.filter((t) => t.kind === "holiday")).toHaveLength(13);
    const jobs = seedJobs();
    expect(jobs).toHaveLength(222);
    expect(new Set(jobs.map((j) => j.key)).size).toBe(222);
  });

  it("uses the same keys the ideas route computes from what parents type", () => {
    for (const topic of seedTopics()) {
      expect(normaliseTopic(topic.label).key).toBe(topic.key);
      if (topic.kind === "parsha") expect(normaliseTopic(`פרשת ${topic.label}`).key).toBe(topic.key);
    }
  });

  it("covers every weekly-portion chip for two years, in Israel and abroad", () => {
    const keys = new Set(seedTopics().map((t) => t.key));
    const start = new Date("2026-09-01T12:00:00Z").getTime();
    for (let week = 0; week < 104; week++) {
      const date = new Date(start + week * 7 * 24 * 3600 * 1000);
      for (const il of [true, false]) {
        const chip = weeklyChip(weeklyPortion({ date, il }));
        expect(keys, `${date.toISOString()} il=${il} → ${chip.value}`).toContain(normaliseTopic(chip.value).key);
      }
    }
  });
});

describe("seedIdeas", () => {
  it("fills every missing row, then skips them all on a rerun", async () => {
    const first = await seedIdeas(state.db!, { generate: fakeGenerate, concurrency: 8 });
    expect(first).toMatchObject({ total: 222, created: 222, skipped: 0, failed: [] });
    expect(await rowCount()).toBe(222);

    fakeGenerate.mockClear();
    const second = await seedIdeas(state.db!, { generate: fakeGenerate });
    expect(second).toMatchObject({ created: 0, skipped: 222, failed: [] });
    expect(fakeGenerate).not.toHaveBeenCalled();
  });

  it("never overwrites an existing row", async () => {
    const key = ideaSetKey("parsha:Noach", "6-8");
    const handWritten = SAMPLE_IDEAS.ideas.map((i) => ({ ...i, title: `ידני ${i.title}` }));
    await saveIdeaSet(state.db!, { key, topic: "נח", age: "6-8", ideas: handWritten });

    const result = await seedIdeas(state.db!, { generate: fakeGenerate });
    expect(result).toMatchObject({ created: 221, skipped: 1 });
    expect(fakeGenerate.mock.calls.some(([t, a]) => t.key === "parsha:Noach" && a === "6-8")).toBe(false);
    const { rows } = await state.client!.query<{ ideas: unknown }>("select ideas from idea_sets where key = $1", [key]);
    expect(rows[0].ideas).toEqual(handWritten);
  });

  it("reports failures without stopping, and a rerun fills only those", async () => {
    const flaky = vi.fn(async (topic: Topic, age: Age) => {
      if (topic.kind === "holiday") throw new Error("gateway timeout");
      return fakeGenerate(topic, age);
    });
    const log = vi.fn();
    const first = await seedIdeas(state.db!, { generate: flaky, log });
    expect(first.created).toBe(183);
    expect(first.failed).toHaveLength(39);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("✗ holiday:Chanukah|3-5: gateway timeout"));

    const retry = await seedIdeas(state.db!, { generate: fakeGenerate });
    expect(retry).toMatchObject({ created: 39, skipped: 183, failed: [] });
    expect(await rowCount()).toBe(222);
  });

  it("dry run lists missing rows without generating or writing", async () => {
    const result = await seedIdeas(state.db!, { generate: fakeGenerate, dryRun: true });
    expect(result.missing).toHaveLength(222);
    expect(fakeGenerate).not.toHaveBeenCalled();
    expect(await rowCount()).toBe(0);
  });
});

describe("after seeding", () => {
  it("portion, holiday and weekly-chip topics return ideas with no LLM call", async () => {
    await seedIdeas(state.db!, { generate: fakeGenerate, concurrency: 8 });
    const weekly = weeklyChip(weeklyPortion({ date: new Date("2026-11-25T12:00:00Z") })).value;

    for (const [topic, key] of [
      ["פרשת וישלח", "parsha:Vayishlach"],
      ["וַיִּשְׁלַח", "parsha:Vayishlach"],
      ["חנוכה", "holiday:Chanukah"],
      [weekly, "parsha:Vayishlach"],
      ["פרשת מטות-מסעי", "parsha:Matot-Masei"],
    ]) {
      const res = await ideasRoute.POST(post("/api/ideas", { topic, age: "9-12" }));
      const body = (await res.json()) as { cached: boolean; ideas: { description: string }[] };
      expect(body.cached, topic).toBe(true);
      expect(body.ideas[0].description).toBe(`${key} 9-12`);
    }
    expect(llm.generateIdeas).not.toHaveBeenCalled();
  });
});
