import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import type { Db } from "@/db";
import { createTestDb } from "@/tests/db";
import { checkRateLimit, DEFAULT_LIMIT, getClientIp } from "./rateLimit";

let db: Db;
let client: PGlite;

beforeEach(async () => {
  ({ db, client } = await createTestDb());
});
afterAll(() => client?.close());

const NOW = new Date("2026-11-25T10:15:00Z");

describe("checkRateLimit", () => {
  it("allows requests up to the limit and blocks the next one", async () => {
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await checkRateLimit(db, "1.2.3.4", { limit: 3, now: NOW }));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results.map((r) => r.remaining)).toEqual([2, 1, 0, 0]);
    expect(results[3].resetAt.toISOString()).toBe("2026-11-25T11:00:00.000Z");
  });

  it("counts each IP separately", async () => {
    await checkRateLimit(db, "1.1.1.1", { limit: 1, now: NOW });
    expect((await checkRateLimit(db, "1.1.1.1", { limit: 1, now: NOW })).allowed).toBe(false);
    expect((await checkRateLimit(db, "2.2.2.2", { limit: 1, now: NOW })).allowed).toBe(true);
  });

  it("resets in the next window", async () => {
    await checkRateLimit(db, "1.1.1.1", { limit: 1, now: NOW });
    expect((await checkRateLimit(db, "1.1.1.1", { limit: 1, now: NOW })).allowed).toBe(false);
    const later = new Date("2026-11-25T11:00:01Z");
    expect((await checkRateLimit(db, "1.1.1.1", { limit: 1, now: later })).allowed).toBe(true);
  });

  it("is atomic under concurrent requests", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => checkRateLimit(db, "9.9.9.9", { limit: 5, now: NOW })),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
    expect(Math.max(...results.map((r) => r.count))).toBe(10);
  });

  it("reads the limit from RATE_LIMIT_PER_HOUR, defaulting to 20", async () => {
    const prev = process.env.RATE_LIMIT_PER_HOUR;
    try {
      delete process.env.RATE_LIMIT_PER_HOUR;
      expect((await checkRateLimit(db, "a", { now: NOW })).limit).toBe(DEFAULT_LIMIT);
      process.env.RATE_LIMIT_PER_HOUR = "2";
      expect((await checkRateLimit(db, "b", { now: NOW })).limit).toBe(2);
      process.env.RATE_LIMIT_PER_HOUR = "nonsense";
      expect((await checkRateLimit(db, "c", { now: NOW })).limit).toBe(DEFAULT_LIMIT);
    } finally {
      if (prev === undefined) delete process.env.RATE_LIMIT_PER_HOUR;
      else process.env.RATE_LIMIT_PER_HOUR = prev;
    }
  });
});

describe("getClientIp", () => {
  it("uses the first x-forwarded-for address, then x-real-ip", () => {
    expect(getClientIp(new Headers({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" }))).toBe("5.6.7.8");
    expect(getClientIp(new Headers({ "x-real-ip": "9.9.9.9" }))).toBe("9.9.9.9");
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});
