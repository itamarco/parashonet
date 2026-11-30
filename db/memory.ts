import { DEFAULT_PROMPTS, PROMPTS_KEY } from "./defaultPrompts";
import type { Db } from "./index";

type Entry = { value: string | Map<string, string>; expiresAt: number | null };

/** In-memory Db with the same behavior as Redis (TTL, NX, counters). For tests and e2e. */
export class MemoryDb implements Db {
  private readonly data = new Map<string, Entry>();

  /** A store that starts with the default prompts, like a seeded Redis. */
  static seeded(): MemoryDb {
    const db = new MemoryDb();
    db.data.set(PROMPTS_KEY, { value: new Map(Object.entries(DEFAULT_PROMPTS)), expiresAt: null });
    return db;
  }

  private live(key: string): Entry | undefined {
    const entry = this.data.get(key);
    if (entry && entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.data.delete(key);
      return undefined;
    }
    return entry;
  }

  private expiry(ttlSeconds?: number): number | null {
    return ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
  }

  async get(key: string) {
    const value = this.live(key)?.value;
    if (value === undefined) return null;
    if (typeof value !== "string") throw new Error(`WRONGTYPE ${key} is not a string`);
    return value;
  }

  async set(key: string, value: string, options: { ttlSeconds?: number; onlyIfMissing?: boolean } = {}) {
    if (options.onlyIfMissing && this.live(key)) return false;
    this.data.set(key, { value, expiresAt: this.expiry(options.ttlSeconds) });
    return true;
  }

  async del(...keys: string[]) {
    let removed = 0;
    for (const key of keys) if (this.live(key) && this.data.delete(key)) removed++;
    return removed;
  }

  async incr(key: string, ttlSeconds: number) {
    const entry = this.live(key);
    const count = (entry ? Number(entry.value) : 0) + 1;
    this.data.set(key, { value: String(count), expiresAt: entry ? entry.expiresAt : this.expiry(ttlSeconds) });
    return count;
  }

  async hgetall(key: string) {
    const entry = this.live(key);
    if (!entry) return {};
    if (typeof entry.value === "string") throw new Error(`WRONGTYPE ${key} is not a hash`);
    return Object.fromEntries(entry.value);
  }

  async hset(key: string, fields: Record<string, string>) {
    const entry = this.live(key);
    if (entry && typeof entry.value === "string") throw new Error(`WRONGTYPE ${key} is not a hash`);
    const hash = entry ? (entry.value as Map<string, string>) : new Map<string, string>();
    for (const [k, v] of Object.entries(fields)) hash.set(k, v);
    this.data.set(key, { value: hash, expiresAt: entry?.expiresAt ?? null });
  }

  async keys(prefix: string) {
    return [...this.data.keys()].filter((key) => key.startsWith(prefix) && this.live(key));
  }

  /** Seconds until `key` expires, null without a TTL, undefined when missing. For tests. */
  ttl(key: string): number | null | undefined {
    const entry = this.live(key);
    if (!entry) return undefined;
    return entry.expiresAt === null ? null : Math.ceil((entry.expiresAt - Date.now()) / 1000);
  }
}
