import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, callLlm, errorResponse, handle, MESSAGES, readBody } from "./api";
import { z } from "zod";

afterEach(() => vi.restoreAllMocks());
const req = () => new Request("http://localhost/api/story?token=secret", { method: "POST" });

describe("API error logging", () => {
  it("logs caught errors once with the route, method, status, cause and matching request ID", async () => {
    const output = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handle(req(), async () => callLlm(async () => { throw new Error("Gateway model is unavailable"); }));
    expect(res.status).toBe(502);
    expect(output).toHaveBeenCalledTimes(1);
    expect(JSON.parse(output.mock.calls[0][0])).toMatchObject({
      message: "LLM generation failed", path: "/api/story", method: "POST", status: 502,
      requestId: res.headers.get("X-Request-ID"), error: { message: "Gateway model is unavailable" },
    });
    expect(await res.json()).toEqual({ error: MESSAGES.llmFailed });
    expect(output.mock.calls[0][0]).not.toContain("?token");
  });

  it("logs both returned error responses and unexpected exceptions", async () => {
    const output = vi.spyOn(console, "error").mockImplementation(() => {});
    await handle(req(), async () => errorResponse(401, "Not logged in."));
    const res = await handle(req(), async () => { throw new Error("Database connection refused"); });
    expect(res.status).toBe(500);
    expect(output.mock.calls.map(([line]) => JSON.parse(line))).toEqual([
      expect.objectContaining({ message: "API request rejected", status: 401, reason: "Not logged in." }),
      expect.objectContaining({ message: "Unexpected API error", status: 500, error: expect.objectContaining({ message: "Database connection refused" }) }),
    ]);
    expect(await res.json()).toEqual({ error: MESSAGES.serverError });
  });

  it("names invalid fields without logging submitted values", async () => {
    const output = vi.spyOn(console, "error").mockImplementation(() => {});
    const request = new Request("http://localhost/api/feedback", { method: "POST", body: JSON.stringify({ message: "private-message" }) });
    await handle(request, async () => {
      await readBody(request, z.object({ message: z.string().max(5) }));
      return Response.json({ ok: true });
    });
    expect(output.mock.calls[0][0]).toContain("message: too_big");
    expect(output.mock.calls[0][0]).not.toContain("private-message");
  });

  it("preserves API error status and headers, and leaves successes quiet", async () => {
    const output = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handle(req(), async () => { throw new ApiError(429, "Rate limited", { "Retry-After": "60" }); });
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("60");
    output.mockClear();
    expect((await handle(req(), async () => Response.json({ ok: true }))).status).toBe(200);
    expect(output).not.toHaveBeenCalled();
  });
});
