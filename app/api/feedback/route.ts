import { z } from "zod";
import { getDb } from "@/db";
import { ApiError, enforceFeedbackRateLimit, enforceNotBot, handle, readBody, sessionIdField } from "@/lib/api";

const Body = z.object({
  message: z.string().trim().min(1).max(5000),
  sessionId: sessionIdField,
});

export async function POST(req: Request): Promise<Response> {
  return handle(req, async () => {
    await enforceNotBot();
    const { message, sessionId } = await readBody(req, Body);
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const to = process.env.FEEDBACK_EMAIL_TO?.trim();
    const from = process.env.FEEDBACK_EMAIL_FROM?.trim();
    if (!apiKey || !to || !from) {
      const missing = [!apiKey && "RESEND_API_KEY", !to && "FEEDBACK_EMAIL_TO", !from && "FEEDBACK_EMAIL_FROM"].filter(Boolean);
      throw new ApiError(503, "שליחת פידבק אינה זמינה כרגע. נסו שוב מאוחר יותר.", {},
        { message: `Feedback email configuration missing: ${missing.join(", ")}` });
    }

    await enforceFeedbackRateLimit(await getDb(), req);
    const timestamp = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jerusalem",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
      hourCycle: "h23", timeZoneName: "shortOffset",
    }).format(new Date());
    let response: Response;
    try {
      response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: [to],
          subject: "פידבק חדש — מעשה בפרשה",
          text: `${message}\n\n---\nTimestamp (Asia/Jerusalem): ${timestamp}\nLangfuse session ID: ${sessionId}`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (cause) {
      throw new ApiError(502, "לא הצלחנו לשלוח את הפידבק. נסו שוב בעוד רגע.", {},
        { message: "Feedback email request to Resend failed or timed out", cause });
    }
    if (!response.ok) {
      const data = await response.json().catch(() => null) as { name?: unknown; message?: unknown } | null;
      const name = typeof data?.name === "string" ? data.name : "unknown_error";
      const reason = typeof data?.message === "string" ? data.message.slice(0, 2000) : "No JSON error message returned";
      throw new ApiError(502, "לא הצלחנו לשלוח את הפידבק. נסו שוב בעוד רגע.", {}, {
        message: "Feedback email rejected by Resend",
        providerStatus: response.status,
        cause: new Error(`${name}: ${reason}`),
      });
    }
    return Response.json({ ok: true });
  });
}
