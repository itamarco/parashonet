import { describe, expect, it } from "vitest";
import type { Redis } from "@upstash/redis";
import { UpstashDb } from "./index";

describe("UpstashDb.hgetall", () => {
  it("reads the raw [field, value, ...] reply that automaticDeserialization: false returns", async () => {
    const redis = { hgetall: async () => ["system", "s", "story", "42"] } as unknown as Redis;
    expect(await new UpstashDb(redis).hgetall("prompts")).toEqual({ system: "s", story: "42" });
  });

  it("returns an empty object for a missing hash", async () => {
    const redis = { hgetall: async () => null } as unknown as Redis;
    expect(await new UpstashDb(redis).hgetall("prompts")).toEqual({});
  });
});
