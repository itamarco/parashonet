import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import type { Db } from "@/db";
import { adminSessions } from "@/db/schema";
import { checkRateLimit, getClientIp } from "./rateLimit";

/**
 * Session cookie for /admin. Each login gets a random token; the server stores its
 * hash with an expiry, so a session ends on logout, on expiry, or when ADMIN_PASSWORD changes.
 */
export const ADMIN_COOKIE = "admin_session";
const SESSION_HOURS = 72;
const LOGIN_ATTEMPTS_PER_HOUR = 10;

/** ADMIN_PASSWORD, or null when unset (the admin panel is then disabled). */
export function adminPassword(): string | null {
  return process.env.ADMIN_PASSWORD?.trim() || null;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Fingerprint of the current password; sessions with another tag are invalid. */
function passwordTag(password: string): string {
  return createHmac("sha256", password).update("parashonet-admin-session").digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  // Hash both sides so lengths match and timing does not leak the length.
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(input: string): boolean {
  const password = adminPassword();
  return password !== null && safeEqual(input, password);
}

function readCookie(req: Request, name: string): string | null {
  for (const part of req.headers.get("cookie")?.split(";") ?? []) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) {
      try {
        return decodeURIComponent(v.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** True when the request carries a live admin session for the current password. */
export async function isAdmin(db: Db, req: Request): Promise<boolean> {
  const password = adminPassword();
  const token = readCookie(req, ADMIN_COOKIE);
  if (password === null || !token) return false;
  const [row] = await db
    .select({ passwordTag: adminSessions.passwordTag })
    .from(adminSessions)
    .where(and(eq(adminSessions.tokenHash, sha256(token)), gt(adminSessions.expiresAt, new Date())));
  return row !== undefined && safeEqual(row.passwordTag, passwordTag(password));
}

function cookie(value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

/** Stores a new session and returns its Set-Cookie value. Call only after checkPassword succeeds. */
export async function createSession(db: Db): Promise<string> {
  const password = adminPassword();
  if (!password) throw new Error("ADMIN_PASSWORD is not set");
  const now = new Date();
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, now));
  const token = randomBytes(32).toString("base64url");
  const maxAge = SESSION_HOURS * 60 * 60;
  await db.insert(adminSessions).values({
    tokenHash: sha256(token),
    passwordTag: passwordTag(password),
    expiresAt: new Date(now.getTime() + maxAge * 1000),
  });
  return cookie(token, maxAge);
}

/** Revokes the request's session on the server and returns a Set-Cookie value that clears it. */
export async function endSession(db: Db, req: Request): Promise<string> {
  const token = readCookie(req, ADMIN_COOKIE);
  if (token) await db.delete(adminSessions).where(eq(adminSessions.tokenHash, sha256(token)));
  return cookie("", 0);
}

/** Counts one login attempt for the client IP; false when over the hourly limit. */
export async function allowLoginAttempt(db: Db, req: Request): Promise<boolean> {
  const ip = `admin-login:${getClientIp(req.headers)}`;
  const { allowed } = await checkRateLimit(db, ip, { limit: LOGIN_ATTEMPTS_PER_HOUR });
  return allowed;
}
