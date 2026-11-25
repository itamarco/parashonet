import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Db } from "@/db";
import { checkRateLimit, getClientIp } from "./rateLimit";

/** Session cookie for /admin. Its value is derived from ADMIN_PASSWORD, so changing the password logs everyone out. */
export const ADMIN_COOKIE = "admin_session";
const SESSION_DAYS = 7;
const LOGIN_ATTEMPTS_PER_HOUR = 10;

/** ADMIN_PASSWORD, or null when unset (the admin panel is then disabled). */
export function adminPassword(): string | null {
  return process.env.ADMIN_PASSWORD?.trim() || null;
}

function sessionToken(password: string): string {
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
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

/** True when the request carries a valid admin session cookie. */
export function isAdmin(req: Request): boolean {
  const password = adminPassword();
  const token = readCookie(req, ADMIN_COOKIE);
  return password !== null && token !== null && safeEqual(token, sessionToken(password));
}

function cookie(value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

/** Set-Cookie value for a new session. Call only after checkPassword succeeds. */
export function sessionCookie(): string {
  const password = adminPassword();
  if (!password) throw new Error("ADMIN_PASSWORD is not set");
  return cookie(sessionToken(password), SESSION_DAYS * 24 * 60 * 60);
}

export function clearSessionCookie(): string {
  return cookie("", 0);
}

/** Counts one login attempt for the client IP; false when over the hourly limit. */
export async function allowLoginAttempt(db: Db, req: Request): Promise<boolean> {
  const ip = `admin-login:${getClientIp(req.headers)}`;
  const { allowed } = await checkRateLimit(db, ip, { limit: LOGIN_ATTEMPTS_PER_HOUR });
  return allowed;
}
