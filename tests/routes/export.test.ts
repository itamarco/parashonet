import JSZip from "jszip";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVersion } from "@/lib/cache";
import { SAMPLE_STORY } from "@/lib/llm/mock";
import { post, resetDb, state } from "./harness";

vi.mock("@/db", () => ({
  getDb: () => {
    if (!state.db) throw new Error("test db not ready");
    return state.db;
  },
}));

const docxRoute = await import("@/app/api/export/docx/route");
const gdocRoute = await import("@/app/api/export/gdoc/route");

const SESSION = "session-x";
const TOKEN = "ya29.a0-super-secret-google-token";
let versionId: string;

beforeEach(async () => {
  const db = await resetDb();
  versionId = (await createVersion(db, { sessionId: SESSION, story: SAMPLE_STORY })).id;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
afterAll(async () => {
  await state.client?.close();
});

describe("POST /api/export/docx", () => {
  it("returns the version as a .docx download with a Hebrew file name", async () => {
    const res = await docxRoute.POST(
      post("/api/export/docx", { versionId, sessionId: SESSION, topicLabel: "פרשת וישלח", ageLabel: "6–8" }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(res.headers.get("Content-Disposition")).toContain(
      `filename*=UTF-8''${encodeURIComponent("המתנה של יעקב.docx")}`,
    );
    const zip = await JSZip.loadAsync(await res.arrayBuffer());
    const xml = await zip.file("word/document.xml")!.async("string");
    expect(xml).toContain(SAMPLE_STORY.title);
    expect(xml).toContain("פרשת וישלח · גיל 6–8");
    expect(xml).toContain("<w:bidi/>");
  });

  it("returns 404 for another session's version and 400 for a bad id", async () => {
    expect((await docxRoute.POST(post("/api/export/docx", { versionId, sessionId: "other" }))).status).toBe(404);
    expect((await docxRoute.POST(post("/api/export/docx", { versionId: "x", sessionId: SESSION }))).status).toBe(400);
  });
});

describe("export rate limit", () => {
  it("returns 429 once an IP exceeds EXPORT_LIMIT_PER_HOUR, counted apart from LLM calls", async () => {
    vi.stubEnv("EXPORT_LIMIT_PER_HOUR", "2");
    const body = { versionId, sessionId: SESSION };
    const ip = "198.51.100.30";
    expect((await docxRoute.POST(post("/api/export/docx", body, ip))).status).toBe(200);
    expect((await docxRoute.POST(post("/api/export/docx", body, ip))).status).toBe(200);
    const res = await docxRoute.POST(post("/api/export/docx", body, ip));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await gdocRoute.POST(post("/api/export/gdoc", { ...body, accessToken: TOKEN }, ip))).status).toBe(429);
    vi.unstubAllEnvs();
  });
});

describe("POST /api/export/gdoc", () => {
  /** Captures everything written to the console during a call. */
  function captureConsole() {
    const lines: string[] = [];
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        lines.push(args.map((a) => (a instanceof Error ? `${a.message} ${a.stack}` : JSON.stringify(a) ?? String(a))).join(" "));
      });
    }
    return lines;
  }

  /** Every value stored in every table, as text. */
  async function databaseDump(): Promise<string> {
    const { rows } = await state.client!.query<{ table_schema: string; table_name: string }>(
      "select table_schema, table_name from information_schema.tables where table_schema in ('public', 'drizzle')",
    );
    expect(rows.length).toBeGreaterThan(4);
    const dumps = await Promise.all(
      rows.map((r) => state.client!.query(`select * from "${r.table_schema}"."${r.table_name}"`)),
    );
    return JSON.stringify(dumps.map((d) => d.rows));
  }

  const body = () => ({ versionId, sessionId: SESSION, accessToken: TOKEN, topicLabel: "פרשת וישלח", ageLabel: "6–8" });

  it("creates the doc with the user's token and returns its link", async () => {
    const drive = vi.fn(async () => Response.json({ id: "d1", webViewLink: "https://docs.google.com/document/d/d1/edit" }));
    vi.stubGlobal("fetch", drive);

    const res = await gdocRoute.POST(post("/api/export/gdoc", body()));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "d1", url: "https://docs.google.com/document/d/d1/edit" });
    const init = drive.mock.calls[0] as unknown as [string, RequestInit];
    expect((init[1].headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it("never writes the token to the database or the logs, even when Drive fails", async () => {
    const logs = captureConsole();
    for (const drive of [
      async () => Response.json({ id: "d1" }),
      async () => Response.json({ error: { message: `invalid ${TOKEN}` } }, { status: 401 }),
      async () => Response.json({ error: "quota" }, { status: 500 }),
      async () => {
        throw new TypeError(`fetch failed for ${TOKEN}`);
      },
    ]) {
      vi.stubGlobal("fetch", vi.fn(drive));
      await gdocRoute.POST(post("/api/export/gdoc", body()));
    }
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.join("\n")).not.toContain(TOKEN);
    expect(await databaseDump()).not.toContain(TOKEN);
  });

  it("maps an expired token to 401 and other Drive failures to 502, in Hebrew", async () => {
    captureConsole();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 401 })));
    const expired = await gdocRoute.POST(post("/api/export/gdoc", body()));
    expect(expired.status).toBe(401);
    expect((await expired.json()).error).toContain("Google");

    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    const failed = await gdocRoute.POST(post("/api/export/gdoc", body()));
    expect(failed.status).toBe(502);
    expect((await failed.json()).error).toMatch(/[֐-׿]/);
  });

  it("checks ownership and input before calling Google", async () => {
    const drive = vi.fn();
    vi.stubGlobal("fetch", drive);
    expect((await gdocRoute.POST(post("/api/export/gdoc", { ...body(), sessionId: "other" }))).status).toBe(404);
    expect((await gdocRoute.POST(post("/api/export/gdoc", { ...body(), accessToken: "" }))).status).toBe(400);
    expect(drive).not.toHaveBeenCalled();
  });
});
