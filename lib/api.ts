import { checkBotId } from "botid/server";
import { z } from "zod";
import type { Db } from "@/db";
import { AGES, getVersion } from "@/lib/cache";
import type { Story } from "@/lib/llm/schemas";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { sendAlert } from "@/lib/email";
import { logError } from "@/lib/logger";

/** Hebrew messages shown in the bot bubble. */
export const MESSAGES = {
  badRequest: "לא הבנתי את הבקשה. אפשר לנסות שוב?",
  rateLimited: (minutes: number) =>
    `הגעתם למספר הסיפורים המרבי לשעה. נסו שוב בעוד ${minutes} דקות.`,
  freeTopicRateLimited: (minutes: number) =>
    `הגעתם למספר הנושאים החופשיים המרבי לשעה. נסו שוב בעוד ${minutes} דקות, או בחרו פרשה או חג.`,
  ipDailyLimit: "הגעתם למספר הסיפורים המרבי להיום. נסו שוב מחר.",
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
    readonly diagnostic?: { message: string; cause?: unknown; providerStatus?: number },
  ) {
    super(message, { cause: diagnostic?.cause });
    this.name = "ApiError";
  }
}

export function errorResponse(status: number, message: string, headers: Record<string, string> = {}): Response {
  return Response.json({ error: message }, { status, headers });
}

/** Runs a route body and turns any error into a JSON `{ error }` response in Hebrew. */
export async function handle(req: Request, fn: () => Promise<Response>): Promise<Response> {
  const context = { method: req.method, path: new URL(req.url).pathname, requestId: crypto.randomUUID() };
  try {
    const response = await fn();
    if (!response.ok) {
      const body = await response.clone().json().catch(() => null) as { error?: unknown } | null;
      logError("API request rejected", {
        ...context, status: response.status,
        reason: typeof body?.error === "string" ? body.error : response.statusText,
      });
    }
    response.headers.set("X-Request-ID", context.requestId);
    return response;
  } catch (err) {
    const known = err instanceof ApiError;
    const status = known ? err.status : 500;
    logError(known ? err.diagnostic?.message ?? "API request failed" : "Unexpected API error", {
      ...context, status, providerStatus: known ? err.diagnostic?.providerStatus : undefined,
      error: known ? err.cause ?? err : err,
    });
    return errorResponse(status, known ? err.message : MESSAGES.serverError,
      { ...(known ? err.headers : {}), "X-Request-ID": context.requestId });
  }
}

/** Parses and validates the JSON body, or throws a 400. */
export async function readBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, MESSAGES.badRequest, {}, { message: "Request body is not valid JSON" });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join(".") || "body"}: ${issue.code}`).join("; ");
    throw new ApiError(400, MESSAGES.badRequest, {}, { message: `Request validation failed: ${issues}` });
  }
  return parsed.data;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
export const DEFAULT_DAILY_LIMIT = 500;
export const DEFAULT_FREE_TOPIC_LIMIT = 6;
export const DEFAULT_IP_DAILY_LIMIT = 60;
export const DEFAULT_EXPORT_LIMIT = 60;
/** Share of the site-wide daily cap that triggers an alert email. */
const DAILY_ALERT_RATIO = 0.75;

function envInt(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

/**
 * Counts one hit on `key`; throws a 429 with Retry-After when over `limit`.
 * `onCount` sees the new count first, so alerts fire even on the rejected hit.
 */
async function enforce(
  db: Db,
  key: string,
  limit: number | undefined,
  windowMs: number,
  message: (minutes: number) => string,
  onCount?: (count: number, limit: number) => Promise<void>,
): Promise<void> {
  const now = new Date();
  const result = await checkRateLimit(db, key, { limit, windowMs, now });
  await onCount?.(result.count, result.limit);
  if (result.allowed) return;
  const seconds = Math.max(1, Math.ceil((result.resetAt.getTime() - now.getTime()) / 1000));
  throw new ApiError(429, message(Math.ceil(seconds / 60)), { "Retry-After": String(seconds) });
}

/**
 * Counts one LLM call against, in order:
 * 1. per IP per hour (RATE_LIMIT_PER_HOUR, default 20), for every topic;
 * 2. per IP per hour for free-text topics only (FREE_TOPIC_LIMIT_PER_HOUR, default 6),
 *    because each new free-text topic is a guaranteed cache miss;
 * 3. per IP per day (LLM_DAILY_LIMIT_PER_IP, default 60), so one address cannot take
 *    a large share of the site cap;
 * 4. site-wide per day (LLM_DAILY_LIMIT, default 500), which bounds total LLM cost.
 * Counters are exact (atomic upsert), so each alert email is sent once per day:
 * when an IP reaches its daily cap, and when the site passes 75% of its cap.
 */
export async function enforceRateLimit(db: Db, req: Request, options: { freeTopic?: boolean } = {}): Promise<void> {
  const ip = getClientIp(req.headers);
  await enforce(db, ip, undefined, HOUR_MS, MESSAGES.rateLimited);
  if (options.freeTopic) {
    await enforce(db, `free:${ip}`, envInt("FREE_TOPIC_LIMIT_PER_HOUR", DEFAULT_FREE_TOPIC_LIMIT), HOUR_MS,
      MESSAGES.freeTopicRateLimited);
  }
  await enforce(db, `daily:${ip}`, envInt("LLM_DAILY_LIMIT_PER_IP", DEFAULT_IP_DAILY_LIMIT), DAY_MS,
    () => MESSAGES.ipDailyLimit, async (count, limit) => {
      if (count === limit) {
        await sendAlert("כתובת IP הגיעה למכסה היומית",
          `IP ${ip} reached the per-IP daily limit of ${limit} LLM calls. Further calls from it are blocked until the daily window resets (00:00 UTC).`);
      }
    });
  await enforce(db, "global:llm", envInt("LLM_DAILY_LIMIT", DEFAULT_DAILY_LIMIT), DAY_MS,
    () => MESSAGES.dailyLimit, async (count, limit) => {
      if (count === Math.ceil(limit * DAILY_ALERT_RATIO)) {
        await sendAlert(`האתר עבר ${DAILY_ALERT_RATIO * 100}% מהמכסה היומית`,
          `The site has used ${count} of ${limit} daily LLM calls (${DAILY_ALERT_RATIO * 100}%). Last call came from IP ${ip}. Generation stops for everyone at ${limit} until 00:00 UTC.`);
      }
    });
}

/** Counts one export per client IP per hour (EXPORT_LIMIT_PER_HOUR, default 60). */
export async function enforceExportRateLimit(db: Db, req: Request): Promise<void> {
  const limit = envInt("EXPORT_LIMIT_PER_HOUR", DEFAULT_EXPORT_LIMIT);
  await enforce(db, `export:${getClientIp(req.headers)}`, limit, HOUR_MS, MESSAGES.exportRateLimited);
}

/** Feedback has its own quota, independent of stories and exports. */
export async function enforceFeedbackRateLimit(db: Db, req: Request): Promise<void> {
  await enforce(db, `feedback:${getClientIp(req.headers)}`, 5, HOUR_MS,
    (minutes) => `נשלחו יותר מדי הודעות. נסו שוב בעוד ${minutes} דקות.`);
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
    throw new ApiError(502, MESSAGES.llmFailed, {}, { message: "LLM generation failed", cause: err });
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
