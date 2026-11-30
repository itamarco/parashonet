import { Redis } from "@upstash/redis";
import { MemoryDb } from "./memory";

/**
 * The app's key-value store: Upstash Redis in the app, an in-memory copy in tests and e2e.
 * Values are plain strings; callers do their own JSON. Key layout: see README "Data".
 */
export interface Db {
  get(key: string): Promise<string | null>;
  /** Writes `value`. With `onlyIfMissing`, keeps an existing value. Returns true when written. */
  set(key: string, value: string, options?: { ttlSeconds?: number; onlyIfMissing?: boolean }): Promise<boolean>;
  del(...keys: string[]): Promise<number>;
  /** Adds 1 to a counter and returns the new count. The TTL is set on the first increment only. */
  incr(key: string, ttlSeconds: number): Promise<number>;
  hgetall(key: string): Promise<Record<string, string>>;
  hset(key: string, fields: Record<string, string>): Promise<void>;
  /** All keys that start with `prefix`. For rare admin work: it scans the whole store. */
  keys(prefix: string): Promise<string[]>;
}

/** Set DB_MEMORY=1 (with LLM_MOCK=1) for an in-memory store: e2e and local demos. */
export const MEMORY_FLAG = "DB_MEMORY";

/** Escapes Redis glob characters so a prefix matches literally in SCAN MATCH. */
function globEscape(s: string): string {
  return s.replace(/[*?[\]\\]/g, "\\$&");
}

export class UpstashDb implements Db {
  constructor(private readonly redis: Redis) {}

  async get(key: string) {
    const value = await this.redis.get<string>(key);
    return value === null || value === undefined ? null : String(value);
  }

  async set(key: string, value: string, options: { ttlSeconds?: number; onlyIfMissing?: boolean } = {}) {
    const { ttlSeconds, onlyIfMissing } = options;
    const result = ttlSeconds
      ? onlyIfMissing
        ? await this.redis.set(key, value, { ex: ttlSeconds, nx: true })
        : await this.redis.set(key, value, { ex: ttlSeconds })
      : onlyIfMissing
        ? await this.redis.set(key, value, { nx: true })
        : await this.redis.set(key, value);
    return result !== null;
  }

  async del(...keys: string[]) {
    return keys.length ? this.redis.del(...keys) : 0;
  }

  async incr(key: string, ttlSeconds: number) {
    const [count] = await this.redis.multi().incr(key).expire(key, ttlSeconds, "NX").exec<[number, number]>();
    return Number(count);
  }

  async hgetall(key: string) {
    // With automaticDeserialization off, Upstash returns the raw reply: [field, value, field, value, ...].
    const raw = (await this.redis.hgetall(key)) as unknown;
    if (!raw) return {};
    const pairs: [string, unknown][] = Array.isArray(raw)
      ? Array.from({ length: raw.length / 2 }, (_, i) => [String(raw[2 * i]), raw[2 * i + 1]])
      : Object.entries(raw as Record<string, unknown>);
    return Object.fromEntries(pairs.map(([k, v]) => [k, String(v)]));
  }

  async hset(key: string, fields: Record<string, string>) {
    if (Object.keys(fields).length) await this.redis.hset(key, fields);
  }

  async keys(prefix: string) {
    const found: string[] = [];
    let cursor = "0";
    do {
      const [next, batch] = await this.redis.scan(cursor, { match: `${globEscape(prefix)}*`, count: 1000 });
      found.push(...batch);
      cursor = String(next);
    } while (cursor !== "0");
    return found;
  }
}

let upstashDb: Db | undefined;

/**
 * The app store. Upstash Redis from UPSTASH_REDIS_REST_URL/TOKEN (or the KV_REST_API_*
 * names the Vercel integration sets). With DB_MEMORY=1 (only allowed with LLM_MOCK=1),
 * one in-memory store per server process, seeded with the default prompts.
 */
export async function getDb(): Promise<Db> {
  if (process.env[MEMORY_FLAG] === "1") return getMemoryDb();
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Redis is not configured: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN");
  // Values stay raw strings: automatic JSON parsing would turn a prompt like "42" into a number.
  upstashDb ??= new UpstashDb(new Redis({ url, token, automaticDeserialization: false }));
  return upstashDb;
}

// One shared instance per server process: in dev, routes may load their own copy of
// this module, so the instance lives on globalThis.
const g = globalThis as typeof globalThis & { __parashonetMemoryDb?: Db };

function getMemoryDb(): Db {
  if (process.env.LLM_MOCK !== "1") {
    throw new Error(`${MEMORY_FLAG}=1 is only for test runs with LLM_MOCK=1`);
  }
  g.__parashonetMemoryDb ??= MemoryDb.seeded();
  return g.__parashonetMemoryDb;
}
