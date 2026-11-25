// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_SHORT_PARAGRAPHS, SAMPLE_STORY } from "@/lib/llm/mock";
import type { Topic } from "@/lib/topics";
import { resetDb, state } from "@/tests/routes/harness";

// Real route handlers on an in-memory database, with the mock LLM.
vi.mock("@/db", () => ({
  getDb: () => {
    if (!state.db) throw new Error("test db not ready");
    return state.db;
  },
}));

const routes: Record<string, (req: Request) => Promise<Response>> = {
  "/api/ideas": (await import("@/app/api/ideas/route")).POST,
  "/api/story": (await import("@/app/api/story/route")).POST,
  "/api/revise": (await import("@/app/api/revise/route")).POST,
  "/api/chat-settings": (await import("@/app/api/chat-settings/route")).GET,
};
const { ChatApp, DESKTOP_QUERY } = await import("@/components/chat/ChatApp");

const weekly: Topic = { kind: "parsha", key: "parsha:Vayishlach", label: "וישלח" };
let wide = true;
let clipboard: { writeText: ReturnType<typeof vi.fn> };

beforeEach(async () => {
  vi.stubEnv("LLM_MOCK", "1");
  vi.stubEnv("RATE_LIMIT_PER_HOUR", "50");
  await resetDb();
  wide = true;
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === DESKTOP_QUERY && wide,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string, init?: RequestInit) =>
      routes[path](new Request(`http://localhost${path}`, { ...init, headers: { ...init?.headers, "x-forwarded-for": "10.0.0.2" } })),
    ),
  );
  clipboard = { writeText: vi.fn(async () => {}) };
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
});

afterEach(() => vi.unstubAllGlobals());
afterAll(async () => {
  vi.unstubAllEnvs();
  await state.client?.close();
});

const chat = () => screen.getByRole("region", { name: "שיחה" });
const storySection = () => screen.getByRole("region", { name: "הסיפור" });
const counter = () => screen.getByTestId("version-counter").textContent;

async function reachVersion2() {
  render(<ChatApp weekly={weekly} />);
  fireEvent.click(within(chat()).getByRole("button", { name: "פרשת השבוע — וישלח" }));
  fireEvent.click(await within(chat()).findByRole("button", { name: /המתנה של יעקב/ }));
  await screen.findByTestId("story-document");
  fireEvent.click(within(chat()).getByRole("button", { name: "קצר יותר" }));
  await within(chat()).findByText(/זו גרסה 2/);
}

describe("DesktopView", () => {
  it("shows the chat panel and the story side by side, with a placeholder before the story", () => {
    render(<ChatApp weekly={weekly} />);
    expect(within(chat()).getByText("מדברים עם ספרון")).toBeTruthy();
    expect(within(storySection()).getByTestId("story-placeholder")).toBeTruthy();
    expect(screen.getByRole("button", { name: "סיפור חדש" }).textContent).toContain("סיפור חדש");
    // Chat panel comes first in the DOM (right side in RTL, top when wrapped).
    const [first, second] = screen.getAllByRole("region");
    expect([first, second]).toEqual([chat(), storySection()]);
  });

  it("puts the story in the document, not in the chat", async () => {
    await reachVersion2();
    expect(within(chat()).queryByTestId("story-card")).toBeNull();
    const doc = within(storySection()).getByTestId("story-document");
    expect(within(doc).getByRole("heading", { level: 2 }).textContent).toBe(SAMPLE_STORY.title);
    expect(within(doc).getAllByTestId("activity")).toHaveLength(3);
    expect(within(storySection()).getByText("פרשת וישלח")).toBeTruthy();
    expect(within(storySection()).getByText("גיל 6–8")).toBeTruthy();
  });

  it("לגרסה הקודמת shows the earlier version and updates the counter", async () => {
    await reachVersion2();
    const doc = () => screen.getByTestId("story-document");
    expect(counter()).toBe("גרסה 2 מתוך 2");
    expect(within(doc()).getByText(SAMPLE_SHORT_PARAGRAPHS[0])).toBeTruthy();

    const previous = screen.getByRole("button", { name: "לגרסה הקודמת" });
    fireEvent.click(previous);
    expect(counter()).toBe("גרסה 1 מתוך 2");
    expect(within(doc()).getByText(SAMPLE_STORY.paragraphs[0])).toBeTruthy();
    expect(within(doc()).queryByText(SAMPLE_SHORT_PARAGRAPHS[0])).toBeNull();
    expect((previous as HTMLButtonElement).disabled).toBe(true);

    // Copy uses the version on screen.
    fireEvent.click(screen.getByRole("button", { name: "העתקה" }));
    await screen.findByRole("button", { name: "הועתק!" });
    expect(clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining(SAMPLE_STORY.paragraphs[0]));

    fireEvent.click(screen.getByRole("button", { name: "לגרסה הבאה" }));
    expect(counter()).toBe("גרסה 2 מתוך 2");
    expect(screen.queryByRole("button", { name: "לגרסה הבאה" })).toBeNull();
  });

  it("לסיפור המעודכן returns to the latest version", async () => {
    await reachVersion2();
    fireEvent.click(screen.getByRole("button", { name: "לגרסה הקודמת" }));
    fireEvent.click(within(chat()).getByRole("button", { name: "לסיפור המעודכן" }));
    expect(counter()).toBe("גרסה 2 מתוך 2");
    expect(document.activeElement).toBe(screen.getByTestId("story-document"));
  });

  it("opens the export sheet from the toolbar", async () => {
    await reachVersion2();
    fireEvent.click(screen.getByRole("button", { name: /ייצוא ל-Google Docs/ }));
    expect(screen.getByRole("dialog", { name: "שומרים את הסיפור!" })).toBeTruthy();
  });

  it("uses the phone chat below the desktop breakpoint", () => {
    wide = false;
    render(<ChatApp weekly={weekly} />);
    expect(screen.queryByRole("region", { name: "שיחה" })).toBeNull();
    expect(screen.getByTestId("thread")).toBeTruthy();
  });
});
