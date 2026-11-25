import { sql } from "drizzle-orm";
import type { Db } from "@/db";
import { rateLimits } from "@/db/schema";

export const DEFAULT_LIMIT = 20;
export const DEFAULT_WINDOW_MS = 60 * 60 * 1000;

export type RateLimitOptions = {
  /** Max requests per window. Defaults to RATE_LIMIT_PER_HOUR or 20. */
  limit?: number;
  windowMs?: number;
  now?: Date;
};

export type RateLimitResult = {
  allowed: boolean;
  count: number;
  limit: number;
  remaining: number;
  resetAt: Date;
};

function configuredLimit(): number {
  const n = Number(process.env.RATE_LIMIT_PER_HOUR);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_LIMIT;
}

/**
 * Counts one request for `ip` in the current fixed window and reports whether it
 * is within the limit. Uses a single atomic upsert, so it is safe under concurrency
 * and works with the Neon HTTP driver (no transactions needed).
 */
export async function checkRateLimit(db: Db, ip: string, options: RateLimitOptions = {}): Promise<RateLimitResult> {
  const limit = options.limit ?? configuredLimit();
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const now = options.now ?? new Date();
  const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);

  const [row] = await db
    .insert(rateLimits)
    .values({ ip, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimits.ip, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning({ count: rateLimits.count });

  const count = row.count;
  return {
    allowed: count <= limit,
    count,
    limit,
    remaining: Math.max(0, limit - count),
    resetAt: new Date(windowStart.getTime() + windowMs),
  };
}

/** Client IP from proxy headers (Vercel sets x-forwarded-for). */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
