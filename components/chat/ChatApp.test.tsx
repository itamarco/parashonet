// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_SHORT_PARAGRAPHS, SAMPLE_STORY } from "@/lib/llm/mock";
import type { Topic } from "@/lib/topics";
import { savePrompts } from "@/lib/llm/promptStore";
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
  "/api/export/docx": (await import("@/app/api/export/docx/route")).POST,
  "/api/export/gdoc": (await import("@/app/api/export/gdoc/route")).POST,
  "/api/chat-settings": (await import("@/app/api/chat-settings/route")).GET,
};
const DRIVE_UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
const { ChatApp } = await import("./ChatApp");

const weekly: Topic = { kind: "parsha", key: "parsha:Vayishlach", label: "וישלח" };
let fetchMock: ReturnType<typeof vi.fn>;
let clipboard: { writeText: ReturnType<typeof vi.fn> };

beforeEach(async () => {
  vi.stubEnv("LLM_MOCK", "1");
  vi.stubEnv("RATE_LIMIT_PER_HOUR", "50");
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "test-client.apps.googleusercontent.com");
  await resetDb();
  window.localStorage.clear();
  fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
    if (path.startsWith(DRIVE_UPLOAD)) {
      return Response.json({ id: "doc-1", webViewLink: "https://docs.google.com/document/d/doc-1/edit" });
    }
    const handler = routes[path];
    if (!handler) throw new Error(`unexpected fetch ${path}`);
    return handler(new Request(`http://localhost${path}`, { ...init, headers: { ...init?.headers, "x-forwarded-for": "10.0.0.1" } }));
  });
  vi.stubGlobal("fetch", fetchMock);
  clipboard = { writeText: vi.fn(async () => {}) };
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
});

afterEach(() => {
  delete window.google;
});

afterAll(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const lastCall = (path: string) => fetchMock.mock.calls.filter(([p]) => p === path).at(-1)!;
const chips = () => screen.queryByRole("group", { name: "הצעות" });
const chip = (name: string) => within(chips()!).getByRole("button", { name });

async function reachStory() {
  render(<ChatApp weekly={weekly} />);
  fireEvent.click(chip("פרשת השבוע — וישלח"));
  const card = await screen.findByRole("button", { name: /המתנה של יעקב/ });
  fireEvent.click(card);
  return screen.findByTestId("story-card");
}

describe("ChatApp", () => {
  it("restores the chat after a refresh, with the same session; new story clears it", async () => {
    await reachStory();
    const storySession = JSON.parse(lastCall("/api/story")[1].body).sessionId;
    cleanup();

    // A refresh: a fresh render restores the story from localStorage.
    render(<ChatApp weekly={weekly} />);
    const story = await screen.findByTestId("story-card");
    expect(within(story).getByRole("heading", { level: 2 }).textContent).toBe(SAMPLE_STORY.title);

    // Revising still works: the same session owns the version.
    fireEvent.click(chip("קצר יותר"));
    await screen.findByText(/זו גרסה 2/);
    expect(JSON.parse(lastCall("/api/revise")[1].body).sessionId).toBe(storySession);

    fireEvent.click(screen.getByRole("button", { name: "סיפור חדש" }));
    expect(window.localStorage.getItem("parashonet.chat")).toBeNull();
    cleanup();
    render(<ChatApp weekly={weekly} />);
    expect(chip("פרשת השבוע — וישלח")).toBeTruthy();
    expect(screen.queryByTestId("story-card")).toBeNull();
  });

  it("runs the full flow: chip → idea → story → change chip → export sheet", async () => {
    render(<ChatApp weekly={weekly} />);

    // Greeting and start chips with the weekly portion.
    expect(screen.getByText("שבת שלום!")).toBeTruthy();
    expect(chip("פרשת השבוע — וישלח")).toBeTruthy();
    expect(chip("חנוכה")).toBeTruthy();

    fireEvent.click(chip("פרשת השבוע — וישלח"));
    expect(await screen.findByText("חושבים על רעיונות…", { selector: "span[aria-hidden]" })).toBeTruthy();
    expect(chips()).toBeNull();

    // Three idea cards; chips stay hidden while choosing.
    const ideaButtons = await screen.findAllByRole("button", { name: /המתנה של יעקב|המאבק בלילה|הדרך הביתה/ });
    expect(ideaButtons).toHaveLength(3);
    expect(chips()).toBeNull();
    expect(JSON.parse(lastCall("/api/ideas")[1].body)).toEqual({ topic: "פרשת וישלח", age: "6-8" });

    fireEvent.click(ideaButtons[0]);
    const story = await screen.findByTestId("story-card");
    expect(within(story).getByRole("heading", { level: 2 }).textContent).toBe(SAMPLE_STORY.title);
    expect(within(story).getByText("פרשת וישלח")).toBeTruthy();
    expect(within(story).getByText("גיל 6–8")).toBeTruthy();
    expect(within(story).getByText("גרסה 1")).toBeTruthy();
    expect(within(story).getAllByTestId("activity")).toHaveLength(3);
    expect(screen.getByRole("button", { name: /המתנה של יעקב/ }).getAttribute("aria-pressed")).toBe("true");

    // Change chips; a revision gives version 2 and a jump button.
    fireEvent.click(chip("קצר יותר"));
    expect(await screen.findByText(/זו גרסה 2/)).toBeTruthy();
    expect(within(story).getByText("גרסה 2")).toBeTruthy();
    expect(within(story).getByText(SAMPLE_SHORT_PARAGRAPHS[0])).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "לסיפור המעודכן" }));
    expect(document.activeElement).toBe(story);

    // Export sheet opens and closes.
    fireEvent.click(within(story).getByRole("button", { name: /ייצוא ל-Google Docs/ }));
    const dialog = screen.getByRole("dialog", { name: "שומרים את הסיפור!" });
    expect(within(dialog).getByRole("button", { name: "המשך עם Google" })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "ביטול" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("sends typed text: a free topic, then the parent's own idea", async () => {
    render(<ChatApp weekly={weekly} />);
    const input = screen.getByLabelText("הודעה");
    fireEvent.change(input, { target: { value: "חברות בגן" } });
    fireEvent.submit(input.closest("form")!);
    await screen.findAllByRole("button", { name: /המתנה של יעקב/ });
    expect(screen.getByPlaceholderText("או כתבו רעיון משלכם…")).toBeTruthy();

    fireEvent.change(input, { target: { value: "ילדה שמשתפת צעצועים" } });
    fireEvent.submit(input.closest("form")!);
    await screen.findByTestId("story-card");
    const body = JSON.parse(lastCall("/api/story")[1].body);
    expect(body).toEqual({ topic: "חברות בגן", idea: { title: "ילדה שמשתפת צעצועים" }, age: "6-8", sessionId: expect.any(String) });
  });

  it("copy shows הועתק!", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const story = await reachStory();
      fireEvent.click(within(story).getByRole("button", { name: "העתקה" }));
      expect(await within(story).findByRole("button", { name: "הועתק!" })).toBeTruthy();
      expect(clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining(SAMPLE_STORY.title));
      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(within(story).getByRole("button", { name: "העתקה" })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("age dropdown sets the age for new requests, and + starts over keeping the age", async () => {
    render(<ChatApp weekly={weekly} />);
    const age = () => screen.getByRole("combobox", { name: "גיל הילדים" }) as HTMLSelectElement;
    expect(age().value).toBe("6-8");
    expect(Array.from(age().options).map((o) => o.textContent)).toEqual(["גיל 3–5", "גיל 6–8", "גיל 9–12"]);
    fireEvent.change(age(), { target: { value: "3-5" } });
    expect(age().value).toBe("3-5");

    fireEvent.click(chip("חנוכה"));
    expect(age().disabled).toBe(true);
    await screen.findAllByRole("button", { name: /המתנה של יעקב/ });
    expect(JSON.parse(lastCall("/api/ideas")[1].body)).toEqual({ topic: "חנוכה", age: "3-5" });

    fireEvent.click(screen.getByRole("button", { name: "סיפור חדש" }));
    expect(chip("פרשת השבוע — וישלח")).toBeTruthy();
    expect(age().value).toBe("3-5");
  });

  it("changing the age after the story sends the age-change request from /admin", async () => {
    await savePrompts(state.db!, { ageChange: "כתוב מחדש לגילאי {{age}}" });
    const story = await reachStory();
    await waitFor(() => expect(fetchMock.mock.calls.some(([p]) => p === "/api/chat-settings")).toBe(true));
    // Let the settings response land.
    await act(async () => {});
    fireEvent.change(screen.getByRole("combobox", { name: "גיל הילדים" }), { target: { value: "9-12" } });

    expect(await screen.findByText("כתוב מחדש לגילאי 9–12")).toBeTruthy();
    await screen.findByText(/זו גרסה 2/);
    expect(JSON.parse(lastCall("/api/revise")[1].body)).toMatchObject({ request: "כתוב מחדש לגילאי 9–12", age: "9-12" });
    expect(within(story).getByText("גיל 9–12")).toBeTruthy();
  });

  it("in a holiday week, the weekly chip names the holiday and runs the full flow", async () => {
    render(<ChatApp weekly={{ kind: "holiday", key: "holiday:Pesach", label: "פסח" }} />);
    const weeklyChip = screen.getByTestId("chip-weekly");
    expect(weeklyChip.textContent).toBe("פסח");
    expect(within(chips()!).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "פסח",
      "חנוכה",
      "כיבוד הורים",
      "ט״ו בשבט",
    ]);

    fireEvent.click(weeklyChip);
    fireEvent.click(await screen.findByRole("button", { name: /המתנה של יעקב/ }));
    const story = await screen.findByTestId("story-card");
    expect(within(story).getByText("פסח")).toBeTruthy();
    expect(JSON.parse(lastCall("/api/ideas")[1].body)).toEqual({ topic: "פסח", age: "6-8" });
  });

  it("in a Chanukah week, shows חנוכה once (as the weekly chip)", () => {
    render(<ChatApp weekly={{ kind: "holiday", key: "holiday:Chanukah", label: "חנוכה" }} />);
    const labels = within(chips()!).getAllByRole("button").map((b) => b.textContent);
    expect(labels.filter((l) => l === "חנוכה")).toHaveLength(1);
    expect(screen.getByTestId("chip-weekly").textContent).toBe("חנוכה");
  });

  it("shows the server's Hebrew error and returns to the topic chips", async () => {
    render(<ChatApp weekly={weekly} />);
    fetchMock.mockImplementationOnce(async () =>
      Response.json({ error: "הגעתם למספר הסיפורים המרבי לשעה" }, { status: 429 }),
    );
    fireEvent.click(chip("חנוכה"));
    expect((await screen.findByRole("alert")).textContent).toBe("הגעתם למספר הסיפורים המרבי לשעה");
    await waitFor(() => expect(chip("חנוכה")).toBeTruthy());
  });
});

describe("export", () => {
  /** Fake GIS token client: answers with `response` or calls the error callback. */
  function stubGoogle(result: { token?: string; errorType?: string }) {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "client-123.apps.googleusercontent.com");
    const initTokenClient = vi.fn(
      (config: {
        client_id: string;
        scope: string;
        callback: (r: { access_token?: string }) => void;
        error_callback?: (e: { type?: string }) => void;
      }) => ({
        requestAccessToken: () =>
          result.token ? config.callback({ access_token: result.token }) : config.error_callback?.({ type: result.errorType }),
      }),
    );
    window.google = { accounts: { oauth2: { initTokenClient } } };
    return initTokenClient;
  }

  async function openSheet() {
    const story = await reachStory();
    fireEvent.click(within(story).getByRole("button", { name: /ייצוא ל-Google Docs/ }));
    return { story, dialog: screen.getByRole("dialog", { name: "שומרים את הסיפור!" }) };
  }

  it("Word downloads a .docx named after the story and closes the sheet", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    const createObjectURL = vi.fn(() => "blob:story");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const clicks: HTMLAnchorElement[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push(this);
    });

    const { dialog } = await openSheet();
    fireEvent.click(within(dialog).getByRole("button", { name: "הורדה כקובץ Word" }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(clicks[0].download).toBe("המתנה של יעקב.docx");
    const blob = (createObjectURL.mock.calls[0] as unknown as [Blob])[0];
    expect(blob.type).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const request = fetchMock.mock.calls.find((c) => c[0] === "/api/export/docx")!;
    expect(JSON.parse(request[1].body)).toMatchObject({ topicLabel: "פרשת וישלח", ageLabel: "6–8" });
  });

  it("Google asks for drive.file, creates the doc and shows the green bar with an open link", async () => {
    const init = stubGoogle({ token: "ya29.token" });
    const { story, dialog } = await openSheet();
    fireEvent.click(within(dialog).getByRole("button", { name: "המשך עם Google" }));

    const banner = await within(story).findByRole("status");
    expect(banner.textContent).toContain("נשמר ב-Google Docs");
    expect(within(banner).getByRole("link", { name: "פתיחה" }).getAttribute("href")).toBe(
      "https://docs.google.com/document/d/doc-1/edit",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(init.mock.calls[0][0]).toMatchObject({
      client_id: "client-123.apps.googleusercontent.com",
      scope: "https://www.googleapis.com/auth/drive.file",
    });
    // The token goes only to our route, which sends it to Drive.
    expect(JSON.parse(fetchMock.mock.calls.find((c) => c[0] === "/api/export/gdoc")![1].body).accessToken).toBe("ya29.token");
    expect(JSON.stringify({ ...window.localStorage })).not.toContain("ya29.token");

    // A new version hides the bar (it belongs to the exported version).
    fireEvent.click(chip("קצר יותר"));
    await screen.findByText(/זו גרסה 2/);
    expect(within(story).queryByText(/נשמר ב-Google Docs/)).toBeNull();
  });

  it("keeps the sheet open with a message when the Google popup is closed", async () => {
    stubGoogle({ errorType: "popup_closed" });
    const { dialog } = await openSheet();
    fireEvent.click(within(dialog).getByRole("button", { name: "המשך עם Google" }));
    expect((await within(dialog).findByRole("alert")).textContent).toContain("החלון של Google נסגר");
    expect(fetchMock.mock.calls.some((c) => c[0] === "/api/export/gdoc")).toBe(false);
  });
});
