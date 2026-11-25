import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\>]/g, "\\$&");
  const match = css.match(new RegExp(`(^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`rule not found: ${selector}`);
  return match[2];
}

// jsdom has no layout, so guard the CSS that keeps tall content scrollable in the chat column.
describe("chat layout", () => {
  it("the thread scrolls and its children never shrink", () => {
    const chat = read("../components/chat/chat.module.css");
    expect(rule(chat, ".thread")).toMatch(/overflow-y:\s*auto/);
    expect(rule(chat, ".thread > *")).toMatch(/flex-shrink:\s*0/);
  });

  it("the story card never shrinks (it has overflow: hidden)", () => {
    expect(rule(read("../components/story/story.module.css"), ".card")).toMatch(/flex-shrink:\s*0/);
  });
});

describe("desktop layout", () => {
  const css = read("../app/globals.css");

  it("splits into a chat panel of up to 440px and a wide story column that wrap", () => {
    expect(rule(css, ".desk__main")).toMatch(/flex-wrap:\s*wrap/);
    expect(rule(css, ".desk__chat")).toMatch(/max-width:\s*440px/);
    expect(rule(css, ".desk__story")).toMatch(/flex:\s*999 1 560px/);
  });

  it("stacks into one full-width column below 980px", () => {
    const narrow = css.match(/@media \(max-width: 979px\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(narrow).toMatch(/\.desk__chat\s*\{[^}]*flex-basis:\s*100%/);
    expect(narrow).toMatch(/max-width:\s*none/);
  });

  it("the story document and chat messages never shrink", () => {
    expect(rule(css, ".story-doc")).toMatch(/flex-shrink:\s*0/);
    expect(rule(css, ".desk__thread > *")).toMatch(/flex-shrink:\s*0/);
  });
});

describe("export sheet", () => {
  it("is fixed to the viewport, not to the (possibly tall) page", () => {
    expect(rule(read("../components/chat/chat.module.css"), ".overlay")).toMatch(/position:\s*fixed/);
  });
});
