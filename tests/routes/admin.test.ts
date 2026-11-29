import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { promptSettings } from "@/db/schema";
import type { PromptTemplates } from "@/lib/llm/prompts";
import { loadPrompts } from "@/lib/llm/promptStore";
import { seededPrompts } from "@/tests/db";
import { post, resetDb, state } from "./harness";

vi.mock("@/db", () => ({
  getDb: () => {
    if (!state.db) throw new Error("test db not ready");
    return state.db;
  },
}));

const login = await import("@/app/api/admin/login/route");
const logout = await import("@/app/api/admin/logout/route");
const prompts = await import("@/app/api/admin/prompts/route");
const settings = await import("@/app/api/chat-settings/route");
const cache = await import("@/app/api/admin/cache/route");
const { getIdeaSet, saveIdeaSet } = await import("@/lib/cache");

const PASSWORD = "etet7";
const SEEDED: PromptTemplates = await seededPrompts();

beforeEach(async () => {
  vi.stubEnv("ADMIN_PASSWORD", PASSWORD);
  await resetDb();
});
afterEach(() => vi.unstubAllEnvs());
afterAll(async () => {
  await state.client?.close();
});

/** Logs in and returns the "name=value" cookie pair. */
async function sessionCookie(): Promise<string> {
  const res = await login.POST(post("/api/admin/login", { password: PASSWORD }));
  expect(res.status).toBe(204);
  const setCookie = res.headers.get("set-cookie")!;
  expect(setCookie).toContain("HttpOnly");
  expect(setCookie).toContain("SameSite=Strict");
  expect(setCookie).not.toContain(PASSWORD);
  return setCookie.split(";")[0];
}

function req(method: "GET" | "PUT", cookie?: string, body?: unknown): Request {
  return new Request("http://localhost/api/admin/prompts", {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("admin login", () => {
  it("rejects a wrong password", async () => {
    const res = await login.POST(post("/api/admin/login", { password: "nope" }));
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("is disabled when ADMIN_PASSWORD is not set", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect((await login.POST(post("/api/admin/login", { password: "" }))).status).toBe(503);
    expect((await prompts.GET(req("GET", "admin_session="))).status).toBe(401);
  });

  it("limits login attempts per IP", async () => {
    for (let i = 0; i < 10; i++) await login.POST(post("/api/admin/login", { password: "nope" }, "198.51.100.7"));
    const res = await login.POST(post("/api/admin/login", { password: PASSWORD }, "198.51.100.7"));
    expect(res.status).toBe(429);
  });

  it("logout clears the cookie and revokes the session on the server", async () => {
    const cookie = await sessionCookie();
    const res = await logout.POST(new Request("http://localhost/api/admin/logout", { method: "POST", headers: { cookie } }));
    expect(res.headers.get("set-cookie")).toContain("Max-Age=0");
    expect((await prompts.GET(req("GET", cookie))).status).toBe(401);
  });

  it("issues a different random token on every login, and logout ends only that one", async () => {
    const a = await sessionCookie();
    const b = await sessionCookie();
    expect(a).not.toBe(b);
    await logout.POST(new Request("http://localhost/api/admin/logout", { method: "POST", headers: { cookie: a } }));
    expect((await prompts.GET(req("GET", b))).status).toBe(200);
  });

  it("a session expires on the server after 3 days, whatever the browser keeps", async () => {
    const cookie = await sessionCookie();
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(Date.now() + 71 * 60 * 60 * 1000);
      expect((await prompts.GET(req("GET", cookie))).status).toBe(200);
      vi.setSystemTime(Date.now() + 60 * 60 * 1000 + 1000);
      expect((await prompts.GET(req("GET", cookie))).status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a session stops working when the password changes", async () => {
    const cookie = await sessionCookie();
    vi.stubEnv("ADMIN_PASSWORD", "other");
    expect((await prompts.GET(req("GET", cookie))).status).toBe(401);
  });
});

describe("/api/admin/prompts", () => {
  it("requires a session", async () => {
    expect((await prompts.GET(req("GET"))).status).toBe(401);
    expect((await prompts.GET(req("GET", "admin_session=forged"))).status).toBe(401);
    expect((await prompts.PUT(req("PUT", undefined, { system: "x" }))).status).toBe(401);
    expect(await loadPrompts(state.db!)).toEqual(SEEDED);
  });

  it("returns the current prompts", async () => {
    const res = await prompts.GET(req("GET", await sessionCookie()));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.prompts).toEqual(SEEDED);
    expect(body.defaults).toBeUndefined();
    expect(Object.keys(body.fields)).toEqual(["system", "ideas", "story", "revise", "ageChange"]);
  });

  it("saves edits that the LLM calls then use", async () => {
    const cookie = await sessionCookie();
    const res = await prompts.PUT(req("PUT", cookie, { system: "new system", story: "{{topic}} {{idea}}" }));
    expect(res.status).toBe(200);
    expect((await res.json()).prompts.system).toBe("new system");
    expect(await loadPrompts(state.db!)).toEqual({
      ...SEEDED,
      system: "new system",
      story: "{{topic}} {{idea}}",
    });
  });

  it("saves the age-change message, which /api/chat-settings serves", async () => {
    const cookie = await sessionCookie();
    expect(await (await settings.GET()).json()).toEqual({ ageChangeMessage: SEEDED.ageChange });
    const res = await prompts.PUT(req("PUT", cookie, { ageChange: "כתוב מחדש לגילאי {{age}}" }));
    expect(res.status).toBe(200);
    expect(await (await settings.GET()).json()).toEqual({ ageChangeMessage: "כתוב מחדש לגילאי {{age}}" });
  });

  it("/api/chat-settings fails when the prompt is missing from the database", async () => {
    await state.db!.delete(promptSettings).where(eq(promptSettings.key, "ageChange"));
    expect((await settings.GET()).status).toBe(500);
  });

  it("rejects templates missing required placeholders or empty", async () => {
    const cookie = await sessionCookie();
    const res = await prompts.PUT(req("PUT", cookie, { revise: "rewrite {{request}}" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("{{story}}");
    expect((await prompts.PUT(req("PUT", cookie, { system: "   " }))).status).toBe(400);
    expect((await prompts.PUT(req("PUT", cookie, { ageChange: "התאם לגיל" }))).status).toBe(400);
    expect((await prompts.PUT(req("PUT", cookie, { ageChange: `{{age}} ${"x".repeat(300)}` }))).status).toBe(400);
    expect(await loadPrompts(state.db!)).toEqual(SEEDED);
  });
});

describe("/api/admin/cache", () => {
  function del(cookie?: string): Request {
    return new Request("http://localhost/api/admin/cache", {
      method: "DELETE",
      headers: cookie ? { cookie } : {},
    });
  }

  it("requires a session", async () => {
    await saveIdeaSet(state.db!, { key: "k|6-8", topic: "t", age: "6-8", ideas: [] });
    expect((await cache.DELETE(del())).status).toBe(401);
    expect(await getIdeaSet(state.db!, "k|6-8")).not.toBeNull();
  });

  it("wipes the cache and returns the removed counts", async () => {
    await saveIdeaSet(state.db!, { key: "k|6-8", topic: "t", age: "6-8", ideas: [] });
    const res = await cache.DELETE(del(await sessionCookie()));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ideaSets: 1, stories: 0 });
    expect(await getIdeaSet(state.db!, "k|6-8")).toBeNull();
  });
});
