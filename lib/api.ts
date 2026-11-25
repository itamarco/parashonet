import { z } from "zod";
import type { Db } from "@/db";
import { AGES, getVersion } from "@/lib/cache";
import type { Story } from "@/lib/llm/schemas";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

/** Hebrew messages shown in the bot bubble. */
export const MESSAGES = {
  badRequest: "לא הבנתי את הבקשה. אפשר לנסות שוב?",
  rateLimited: (minutes: number) =>
    `ספרון צריך הפסקה קטנה: הגעתם למספר הסיפורים המרבי לשעה. נסו שוב בעוד ${minutes} דקות.`,
  versionNotFound: "לא מצאתי את הסיפור הזה. אפשר להתחיל סיפור חדש עם הכפתור +.",
  llmFailed: "ספרון לא הצליח לכתוב הפעם. נסו שוב בעוד רגע.",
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

/** Counts one LLM call for the client IP; throws a 429 with Retry-After when over the limit. */
export async function enforceRateLimit(db: Db, req: Request): Promise<void> {
  const now = new Date();
  const result = await checkRateLimit(db, getClientIp(req.headers), { now });
  if (result.allowed) return;
  const seconds = Math.max(1, Math.ceil((result.resetAt.getTime() - now.getTime()) / 1000));
  throw new ApiError(429, MESSAGES.rateLimited(Math.ceil(seconds / 60)), { "Retry-After": String(seconds) });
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
