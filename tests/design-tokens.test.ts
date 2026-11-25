import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("../app/globals.css", import.meta.url)), "utf8");

/** Returns the declarations inside the first rule whose selector matches exactly. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`rule not found: ${selector}`);
  return match[2];
}

function token(name: string): string | undefined {
  return rule(":root")
    .match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]
    .trim()
    .toLowerCase();
}

describe("design tokens", () => {
  it.each([
    ["ink", "#2b2160"],
    ["bg", "#eaf6ff"],
    ["accent", "#ffc93c"],
    ["coral", "#ff7a6b"],
    ["lilac", "#c9b8ff"],
    ["title", "#c23a28"],
  ])("--%s is %s", (name, value) => {
    expect(token(name)).toBe(value);
  });

  it("buttons and chips are at least 44px tall", () => {
    expect(token("tap-min")).toBe("44px");
    expect(rule(".btn")).toMatch(/min-height:\s*var\(--tap-min\)/);
    expect(rule(".chip")).toMatch(/min-height:\s*var\(--tap-min\)/);
  });

  it("pressing a .pop element moves it down 3px", () => {
    expect(rule(".pop:active:not(:disabled)")).toMatch(/transform:\s*translateY\(3px\)/);
  });

  it("the header uses the yellow accent", () => {
    expect(rule(".app-header")).toMatch(/background:\s*var\(--accent\)/);
  });
});
