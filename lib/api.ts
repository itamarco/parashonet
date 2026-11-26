import { checkBotId } from "botid/server";
import { z } from "zod";
import type { Db } from "@/db";
import { AGES, getVersion } from "@/lib/cache";
import type { Story } from "@/lib/llm/schemas";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

/** Hebrew messages shown in the bot bubble. */
export const MESSAGES = {
  badRequest: "לא הבנתי את הבקשה. אפשר לנסות שוב?",
  rateLimited: (minutes: number) =>
    `הגעתם למספר הסיפורים המרבי לשעה. נסו שוב בעוד ${minutes} דקות.`,
  dailyLimit: "הגענו למכסת הסיפורים היומית של האתר. נסו שוב מחר.",
  exportRateLimited: (minutes: number) => `יותר מדי הורדות בשעה האחרונה. נסו שוב בעוד ${minutes} דקות.`,
  botBlocked: "לא הצלחנו לאמת את הדפדפן. רעננו את הדף ונסו שוב.",
  versionNotFound: "לא מצאתי את הסיפור הזה. אפשר להתחיל סיפור חדש עם הכפתור +.",
  llmFailed: "לא הצלחנו לכתוב את הסיפור הפעם. נסו שוב בעוד רגע.",
  serverError: "משהו השתבש אצלנו. נסו שוב בעוד רגע.",
  googleAuth: "ההרשאה של Google פגה או בוטלה. נסו שוב ואשרו את החלון של Google.",
  googleFailed: "לא הצלחתי לשמור ב-Google Docs. נסו שוב, או הורידו קובץ Word.",
} as const;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
  }
}

export function errorResponse(status: number, message: string, headers: Record<string, string> = {}): Response {
  return Response.json({ error: message }, { status, headers });
}

/** Runs a route body and turns any error into a JSON `{ error }` response in Hebrew. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) return errorResponse(err.status, err.message, err.headers);
    console.error(err);
    return errorResponse(500, MESSAGES.serverError);
  }
}

/** Parses and validates the JSON body, or throws a 400. */
export async function readBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, MESSAGES.badRequest);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new ApiError(400, MESSAGES.badRequest);
  return parsed.data;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
export const DEFAULT_DAILY_LIMIT = 500;
export const DEFAULT_EXPORT_LIMIT = 60;

function envInt(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

/** Counts one hit on `key`; throws a 429 with Retry-After when over `limit`. */
async function enforce(
  db: Db,
  key: string,
  limit: number | undefined,
  windowMs: number,
  message: (minutes: number) => string,
): Promise<void> {
  const now = new Date();
  const result = await checkRateLimit(db, key, { limit, windowMs, now });
  if (result.allowed) return;
  const seconds = Math.max(1, Math.ceil((result.resetAt.getTime() - now.getTime()) / 1000));
  throw new ApiError(429, message(Math.ceil(seconds / 60)), { "Retry-After": String(seconds) });
}

/**
 * Counts one LLM call: first per client IP (RATE_LIMIT_PER_HOUR), then against a
 * site-wide daily cap (LLM_DAILY_LIMIT, default 500) that bounds total LLM cost.
 */
export async function enforceRateLimit(db: Db, req: Request): Promise<void> {
  await enforce(db, getClientIp(req.headers), undefined, HOUR_MS, MESSAGES.rateLimited);
  await enforce(db, "global:llm", envInt("LLM_DAILY_LIMIT", DEFAULT_DAILY_LIMIT), DAY_MS, () => MESSAGES.dailyLimit);
}

/** Counts one export per client IP per hour (EXPORT_LIMIT_PER_HOUR, default 60). */
export async function enforceExportRateLimit(db: Db, req: Request): Promise<void> {
  const limit = envInt("EXPORT_LIMIT_PER_HOUR", DEFAULT_EXPORT_LIMIT);
  await enforce(db, `export:${getClientIp(req.headers)}`, limit, HOUR_MS, MESSAGES.exportRateLimited);
}

/**
 * Blocks requests that Vercel BotID classifies as bots (403). The route must be
 * listed in instrumentation-client.ts. Runs only on Vercel: local dev, tests and
 * e2e (`next start`) have no BotID headers to check.
 */
export async function enforceNotBot(): Promise<void> {
  if (!process.env.VERCEL) return;
  const { isBot } = await checkBotId();
  if (isBot) throw new ApiError(403, MESSAGES.botBlocked);
}

/** Runs an LLM call; failures become a 502 with a friendly message. */
export async function callLlm<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.error("LLM call failed", err);
    throw new ApiError(502, MESSAGES.llmFailed);
  }
}

// Shared request fields ------------------------------------------------------

export const ageField = z.enum(AGES);
export const sessionIdField = z.string().trim().min(1).max(100);

/** Loads a story version owned by `sessionId`, or throws a Hebrew 404. */
export async function loadOwnedVersion(db: Db, versionId: string, sessionId: string) {
  const version = await getVersion<Story>(db, versionId);
  if (!version || version.sessionId !== sessionId) throw new ApiError(404, MESSAGES.versionNotFound);
  return version;
}
