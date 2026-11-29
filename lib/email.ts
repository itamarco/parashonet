import { logError } from "@/lib/logger";

/** Resend settings from env (shared by feedback and alerts), or the names of the missing variables. */
export function emailConfig():
  | { ok: true; apiKey: string; to: string; from: string }
  | { ok: false; missing: string[] } {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const to = process.env.FEEDBACK_EMAIL_TO?.trim();
  const from = process.env.FEEDBACK_EMAIL_FROM?.trim();
  if (apiKey && to && from) return { ok: true, apiKey, to, from };
  const missing = [!apiKey && "RESEND_API_KEY", !to && "FEEDBACK_EMAIL_TO", !from && "FEEDBACK_EMAIL_FROM"];
  return { ok: false, missing: missing.filter((m): m is string => Boolean(m)) };
}

/** Sends a plain-text email through Resend. Throws on network failure; returns the raw response. */
export async function sendEmail(
  config: { apiKey: string; to: string; from: string },
  subject: string,
  text: string,
  timeoutMs = 10_000,
): Promise<Response> {
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: config.from, to: [config.to], subject, text }),
    signal: AbortSignal.timeout(timeoutMs),
  });
}

/** Timestamp in Israel time, e.g. "29/11/2026, 08:15:00 GMT+2". */
export function israelTime(date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jerusalem",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23", timeZoneName: "shortOffset",
  }).format(date);
}

/**
 * Emails the site owner about abuse or cost. Never throws: a failed alert is logged and
 * must not break the user's request. Skipped silently when email is not configured.
 */
export async function sendAlert(subject: string, text: string): Promise<void> {
  const config = emailConfig();
  if (!config.ok) return;
  try {
    const res = await sendEmail(config, `[מעשה בפרשה] ${subject}`, `${text}\n\n---\nTime (Asia/Jerusalem): ${israelTime()}`, 5_000);
    if (!res.ok) logError("Alert email rejected by Resend", { providerStatus: res.status, subject });
  } catch (error) {
    logError("Alert email request failed", { subject, error });
  }
}
