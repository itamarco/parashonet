import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryDb } from "./memory";

afterEach(() => vi.useRealTimers());

describe("MemoryDb", () => {
  it("expires keys after their TTL", async () => {
    vi.useFakeTimers();
    const db = new MemoryDb();
    await db.set("a", "1", { ttlSeconds: 10 });
    expect(await db.get("a")).toBe("1");
    vi.advanceTimersByTime(10_000);
    expect(await db.get("a")).toBeNull();
  });

  it("keeps the existing value with onlyIfMissing", async () => {
    const db = new MemoryDb();
    expect(await db.set("a", "1", { onlyIfMissing: true })).toBe(true);
    expect(await db.set("a", "2", { onlyIfMissing: true })).toBe(false);
    expect(await db.get("a")).toBe("1");
  });

  it("sets a counter's TTL on the first increment only", async () => {
    vi.useFakeTimers();
    const db = new MemoryDb();
    expect(await db.incr("c", 10)).toBe(1);
    vi.advanceTimersByTime(6_000);
    expect(await db.incr("c", 10)).toBe(2);
    vi.advanceTimersByTime(4_000);
    expect(await db.incr("c", 10)).toBe(1);
  });

  it("lists keys by prefix and deletes them", async () => {
    const db = new MemoryDb();
    await db.set("idea:a", "1");
    await db.set("idea:b", "1");
    await db.set("story:a", "1");
    expect((await db.keys("idea:")).sort()).toEqual(["idea:a", "idea:b"]);
    expect(await db.del("idea:a", "idea:b", "missing")).toBe(2);
  });
});
