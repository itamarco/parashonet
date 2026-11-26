import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { post, resetDb, state } from "./harness";

vi.mock("@/db", () => ({ getDb: () => state.db }));
vi.mock("botid/server", () => ({ checkBotId: vi.fn(async () => ({ isBot: false })) }));

const { POST } = await import("@/app/api/feedback/route");
const { checkBotId } = await import("botid/server");
const body = { message: "  הצעה לשיפור הסיפור  ", sessionId: "langfuse-session-123" };
const send = vi.fn();

beforeEach(async () => {
  await resetDb();
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("RESEND_API_KEY", "re_test-secret");
  vi.stubEnv("FEEDBACK_EMAIL_TO", "owner@gmail.com");
  vi.stubEnv("FEEDBACK_EMAIL_FROM", "feedback@example.com");
  send.mockReset().mockResolvedValue(Response.json({ id: "email-1" }));
  vi.stubGlobal("fetch", send);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
afterAll(async () => { await state.client?.close(); });

describe("POST /api/feedback", () => {
  it("sends to the configured recipient with the existing Langfuse session and server timestamp", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-26T15:00:00Z"));
    const res = await POST(post("/api/feedback", { ...body, timestamp: "fake-client-time", to: "attacker@example.com" }));
    expect(res.status).toBe(200);
    const [url, init] = send.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers).toMatchObject({ Authorization: "Bearer re_test-secret" });
    const email = JSON.parse(init.body as string);
    expect(email).toMatchObject({ to: ["owner@gmail.com"], from: "feedback@example.com" });
    expect(email.text).toContain("הצעה לשיפור הסיפור\n\n---");
    expect(email.text).toContain("Langfuse session ID: langfuse-session-123");
    expect(email.text).toContain("Timestamp (Asia/Jerusalem): 26/11/2026, 17:00:00 GMT+2");
    expect(email.text).not.toContain("fake-client-time");
  });

  it("uses Israel daylight-saving time for summer submissions", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-15T15:00:00Z"));
    expect((await POST(post("/api/feedback", body))).status).toBe(200);
    const email = JSON.parse((send.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(email.text).toContain("Timestamp (Asia/Jerusalem): 15/07/2026, 18:00:00 GMT+3");
  });

  it.each([
    "{", { ...body, message: "  " }, { ...body, message: "a".repeat(5001) },
    { message: "hello" }, { ...body, sessionId: " " },
  ])("rejects invalid input without sending email: %j", async (invalid) => {
    expect((await POST(post("/api/feedback", invalid))).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it.each(["RESEND_API_KEY", "FEEDBACK_EMAIL_TO", "FEEDBACK_EMAIL_FROM"])("returns 503 when %s is missing", async (name) => {
    vi.stubEnv(name, "");
    expect((await POST(post("/api/feedback", body))).status).toBe(503);
    expect(send).not.toHaveBeenCalled();
  });

  it("limits feedback independently to five messages per IP per hour", async () => {
    for (let i = 0; i < 5; i++) expect((await POST(post("/api/feedback", body))).status).toBe(200);
    const res = await POST(post("/api/feedback", body));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(send).toHaveBeenCalledTimes(5);
    expect((await POST(post("/api/feedback", body, "198.51.100.99"))).status).toBe(200);
  });

  it("returns a recoverable error for provider or network failures without exposing secrets", async () => {
    const output = vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockResolvedValueOnce(Response.json({ name: "validation_error", message: "The sender domain is not verified" }, { status: 403 }));
    const rejected = await POST(post("/api/feedback", body));
    expect(rejected.status).toBe(502);
    expect(await rejected.text()).not.toContain("provider details");
    expect(JSON.parse(output.mock.calls[0][0])).toMatchObject({
      message: "Feedback email rejected by Resend", status: 502, providerStatus: 403, path: "/api/feedback",
      error: { message: "validation_error: The sender domain is not verified" },
    });
    send.mockRejectedValueOnce(new Error("re_test-secret"));
    const failed = await POST(post("/api/feedback", body));
    expect(failed.status).toBe(502);
    expect(await failed.text()).not.toContain("re_test-secret");
    expect(JSON.stringify(output.mock.calls)).not.toContain("re_test-secret");
  });

  it("blocks bots on Vercel before sending email", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.mocked(checkBotId).mockResolvedValueOnce({ isBot: true } as Awaited<ReturnType<typeof checkBotId>>);
    expect((await POST(post("/api/feedback", body))).status).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });
});
