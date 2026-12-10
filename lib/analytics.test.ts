// @vitest-environment jsdom
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const mixpanel = { init: vi.fn(), track: vi.fn() };
vi.mock("mixpanel-browser", () => ({ default: mixpanel }));

beforeEach(() => {
  vi.resetModules();
  mixpanel.init.mockClear();
  mixpanel.track.mockClear();
});

afterAll(() => {
  vi.unstubAllEnvs();
});

describe("analytics", () => {
  it("does nothing without a token", async () => {
    vi.stubEnv("NEXT_PUBLIC_MIXPANEL_TOKEN", "");
    const { initAnalytics, track } = await import("./analytics");
    initAnalytics();
    track("Story Copied");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mixpanel.init).not.toHaveBeenCalled();
    expect(mixpanel.track).not.toHaveBeenCalled();
  });

  it("sends events tracked before the SDK loads", async () => {
    vi.stubEnv("NEXT_PUBLIC_MIXPANEL_TOKEN", "tok");
    const { initAnalytics, track } = await import("./analytics");
    initAnalytics();
    track("Topic Submitted", { age: "6-8" });
    await vi.waitFor(() => expect(mixpanel.init).toHaveBeenCalledWith("tok", expect.any(Object)));
    expect(mixpanel.track).toHaveBeenCalledWith("Topic Submitted", { age: "6-8" });
    track("Story Copied");
    expect(mixpanel.track).toHaveBeenLastCalledWith("Story Copied", undefined);
  });

  it("never sends a free-text topic", async () => {
    vi.stubEnv("NEXT_PUBLIC_MIXPANEL_TOKEN", "tok");
    const { initAnalytics } = await import("./analytics");
    const { trackChat } = await import("@/components/chat/trackChat");
    initAnalytics();
    await vi.waitFor(() => expect(mixpanel.init).toHaveBeenCalled());
    trackChat("Ideas Shown", { age: "3-5", topic: { kind: "free", key: "free:סוד", label: "סוד" } });
    trackChat("Ideas Shown", { age: "3-5", topic: { kind: "parsha", key: "parsha:Noach", label: "נח" } });
    const [free, parsha] = mixpanel.track.mock.calls.map(([, props]) => props);
    expect(free).toMatchObject({ topic_kind: "free", topic: null });
    expect(JSON.stringify(free)).not.toContain("סוד");
    expect(parsha).toMatchObject({ topic_kind: "parsha", topic: "parsha:Noach" });
  });
});
