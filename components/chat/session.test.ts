// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { initialState } from "@/lib/flow";
import { CHAT_TTL_MS, getSessionId, loadChat, saveChat, startNewSession } from "./session";

const chat = { ...initialState(), topicText: "חנוכה" };

beforeEach(() => {
  window.localStorage.clear();
  startNewSession();
});

describe("session id and saved chat", () => {
  it("keeps the id until a new session starts", () => {
    const first = getSessionId();
    expect(getSessionId()).toBe(first);
    startNewSession();
    expect(getSessionId()).not.toBe(first);
  });

  it("restores the chat and its session id", () => {
    saveChat(chat, 1000);
    const id = getSessionId();
    startNewSession(); // a different id, as on a fresh page…
    window.localStorage.setItem("parashonet.chat", JSON.stringify({ sessionId: id, savedAt: 1000, state: chat }));
    expect(loadChat(1000 + CHAT_TTL_MS)).toEqual(chat);
    expect(getSessionId()).toBe(id); // …gets the saved id back
  });

  it("drops a chat older than 7 days", () => {
    saveChat(chat, 1000);
    expect(loadChat(1001 + CHAT_TTL_MS)).toBeNull();
    expect(window.localStorage.getItem("parashonet.chat")).toBeNull();
  });

  it("new session forgets the saved chat", () => {
    saveChat(chat);
    startNewSession();
    expect(loadChat()).toBeNull();
  });

  it("ignores broken saved data", () => {
    window.localStorage.setItem("parashonet.chat", "{not json");
    expect(loadChat()).toBeNull();
  });
});
