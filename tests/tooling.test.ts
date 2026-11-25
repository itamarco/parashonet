import { describe, expect, it } from "vitest";
import pkg from "@/package.json";

describe("project tooling", () => {
  it("exposes test, lint and typecheck scripts", () => {
    expect(pkg.scripts).toMatchObject({
      test: expect.any(String),
      lint: expect.any(String),
      typecheck: expect.any(String),
    });
  });

  it("runs tests with the mock LLM", () => {
    expect(process.env.LLM_MOCK).toBe("1");
  });
});
