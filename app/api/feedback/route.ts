import { z } from "zod";
import { getDb } from "@/db";
import { ApiError, enforceFeedbackRateLimit, enforceNotBot, handle, readBody, sessionIdField } from "@/lib/api";
import { emailConfig, israelTime, sendEmail } from "@/lib/email";

const Body = z.object({
  message: z.string().trim().min(1).max(5000),
  sessionId: sessionIdField,
});

export async function POST(req: Request): Promise<Response> {
  return handle(req, async () => {
    await enforceNotBot();
    const { message, sessionId } = await readBody(req, Body);
    const config = emailConfig();
    if (!config.ok) {
      throw new ApiError(503, "שליחת פידבק אינה זמינה כרגע. נסו שוב מאוחר יותר.", {},
        { message: `Feedback email configuration missing: ${config.missing.join(", ")}` });
    }

    await enforceFeedbackRateLimit(await getDb(), req);
    let response: Response;
    try {
      response = await sendEmail(config, "פידבק חדש — מעשה בפרשה",
        `${message}\n\n---\nTimestamp (Asia/Jerusalem): ${israelTime()}\nLangfuse session ID: ${sessionId}`);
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
