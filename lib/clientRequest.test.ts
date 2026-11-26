import { afterEach, expect, it, vi } from "vitest";
import { fetchLogged } from "./clientRequest";
import { postJson } from "@/components/chat/api";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("logs HTTP failures with the server request ID, without logging request credentials or content", async () => {
  const output = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "Try again" }, { status: 502, headers: { "X-Request-ID": "req-123" } })));
  const res = await fetchLogged("/api/feedback?token=private", { method: "POST", body: "private feedback" });
  expect(res.status).toBe(502);
  expect(JSON.parse(output.mock.calls[0][0])).toMatchObject({
    message: "Browser API request failed: HTTP error", path: "/api/feedback", status: 502, requestId: "req-123",
  });
  expect(JSON.stringify(output.mock.calls)).not.toContain("private");
});

it("logs network and malformed JSON failures while preserving user-facing errors", async () => {
  const output = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
  expect((await postJson("/api/story", {})).ok).toBe(false);
  expect(output.mock.calls[0][0]).toContain("network error");
  vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>Bad gateway</html>", { status: 502 })));
  expect((await postJson("/api/story", {})).ok).toBe(false);
  expect(output.mock.calls.some(([line]) => line.includes("not valid JSON"))).toBe(true);
});
