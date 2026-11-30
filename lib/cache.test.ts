import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { createTestDb } from "@/tests/db";
import type { MemoryDb } from "@/db/memory";
import {
  CACHE_TTL_SECONDS,
  clearCache,
  createVersion,
  getIdeaSet,
  getStory,
  getVersion,
  ideaSetKey,
  isAge,
  saveIdeaSet,
  saveStory,
  storyKey,
} from "./cache";

let db: Db;

beforeEach(() => {
  db = createTestDb();
});

describe("keys", () => {
  it("builds idea-set keys from topic and age", () => {
    expect(ideaSetKey("parsha:Vayishlach", "6-8")).toBe("parsha:Vayishlach|6-8");
  });

  it("builds story keys that ignore niqqud and spacing in the idea title", () => {
    expect(storyKey("parsha:Vayishlach", " הַמַּתָּנָה  של יעקב", "3-5")).toBe(
      storyKey("parsha:Vayishlach", "המתנה של יעקב", "3-5"),
    );
    expect(storyKey("parsha:Vayishlach", "המתנה של יעקב", "3-5")).not.toBe(
      storyKey("parsha:Vayishlach", "המתנה של יעקב", "6-8"),
    );
  });

  it("validates ages", () => {
    expect(isAge("6-8")).toBe(true);
    expect(isAge("7")).toBe(false);
    expect(isAge(undefined)).toBe(false);
  });
});

describe("idea sets and stories", () => {
  it("returns null on a miss and the saved value on a hit", async () => {
    const key = ideaSetKey("parsha:Vayishlach", "6-8");
    expect(await getIdeaSet(db, key)).toBeNull();
    const ideas = [{ title: "המתנה של יעקב" }];
    await saveIdeaSet(db, { key, ideas });
    expect(await getIdeaSet(db, key)).toEqual(ideas);
  });

  it("keeps the first idea set when two writes race", async () => {
    const key = ideaSetKey("holiday:Chanukah", "3-5");
    await saveIdeaSet(db, { key, ideas: ["first"] });
    await saveIdeaSet(db, { key, ideas: ["second"] });
    expect(await getIdeaSet(db, key)).toEqual(["first"]);
  });

  it("saves and reads stories", async () => {
    const key = storyKey("parsha:Vayishlach", "המתנה של יעקב", "6-8");
    expect(await getStory(db, key)).toBeNull();
    const story = { title: "המתנה של יעקב", paragraphs: ["א"], activities: [] };
    await saveStory(db, { key, story });
    await saveStory(db, { key, story: { title: "other" } });
    expect(await getStory(db, key)).toEqual(story);
  });
});

describe("expiry", () => {
  it("keeps request-time ideas, stories and versions for 90 days, seeded ideas forever", async () => {
    const mem = db as MemoryDb;
    await saveIdeaSet(db, { key: "a|6-8", ideas: [] });
    await saveIdeaSet(db, { key: "seeded|6-8", ideas: [] }, { permanent: true });
    await saveStory(db, { key: "a|6-8|x", story: {} });
    const v1 = await createVersion(db, { sessionId: "s1", story: {} });
    expect(mem.ttl("idea:a|6-8")).toBe(CACHE_TTL_SECONDS);
    expect(mem.ttl("idea:seeded|6-8")).toBeNull();
    expect(mem.ttl("story:a|6-8|x")).toBe(CACHE_TTL_SECONDS);
    expect(mem.ttl(`ver:${v1.id}`)).toBe(CACHE_TTL_SECONDS);
  });
});

describe("clearCache", () => {
  it("removes idea sets and stories but keeps story versions", async () => {
    await saveIdeaSet(db, { key: "a|6-8", ideas: [] });
    await saveIdeaSet(db, { key: "b|3-5", ideas: [] });
    await saveStory(db, { key: "a|6-8|x", story: {} });
    const v1 = await createVersion(db, { sessionId: "s1", story: { title: "v1" } });

    expect(await clearCache(db)).toEqual({ ideaSets: 2, stories: 1 });
    expect(await getIdeaSet(db, "a|6-8")).toBeNull();
    expect(await getStory(db, "a|6-8|x")).toBeNull();
    expect(await getVersion(db, v1.id)).not.toBeNull();
    expect(await clearCache(db)).toEqual({ ideaSets: 0, stories: 0 });
  });
});

describe("story versions", () => {
  it("creates version 1, then n+1 linked to the parent and its session", async () => {
    const v1 = await createVersion(db, { sessionId: "s1", story: { title: "v1" } });
    expect(v1).toMatchObject({ sessionId: "s1", parentId: null, version: 1, changeRequest: null });

    const v2 = await createVersion(db, {
      sessionId: "ignored",
      parent: v1,
      story: { title: "v2" },
      changeRequest: "קצר יותר",
    });
    expect(v2).toMatchObject({ sessionId: "s1", parentId: v1.id, version: 2, changeRequest: "קצר יותר" });

    expect(await getVersion(db, v2.id)).toEqual(v2);
  });

  it("returns null for an unknown version", async () => {
    expect(await getVersion(db, "00000000-0000-0000-0000-000000000000")).toBeNull();
  });
});
