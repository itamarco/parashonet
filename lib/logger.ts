type LogContext = { error?: unknown; [key: string]: unknown };

/** Scrub credentials before they reach either the server or browser console. */
function redact(text: string): string {
  let safe = text;
  if (typeof window === "undefined") {
    for (const [key, value] of Object.entries(process.env)) {
      if (value && /SECRET|TOKEN|PASSWORD|API_KEY|REDIS_URL|KV_URL/i.test(key)) {
        safe = safe.split(value).join("[REDACTED]");
      }
    }
  }
  return safe
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [REDACTED]")
    .replace(/\b(?:ya29\.|re_|sk-|sk_)[A-Za-z0-9._-]+/g, "[REDACTED]")
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+:[^\s/@]+@/gi, "$1[REDACTED]@")
    .replace(/([?&](?:token|key|password|secret|access_token|api_key)=)[^\s&#]+/gi, "$1[REDACTED]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[EMAIL]");
}

function describeError(error: unknown, depth = 0): unknown {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message.slice(0, 2000),
      stack: error.stack?.slice(0, 6000),
      cause: depth < 2 && error.cause !== undefined ? describeError(error.cause, depth + 1) : undefined,
    };
  }
  return { message: typeof error === "string" ? error.slice(0, 2000) : "Non-Error exception" };
}

/** One JSON line preserves details in Next.js/Vercel logs. Never pass bodies, headers or tokens. */
export function logError(message: string, context: LogContext = {}): void {
  const { error, ...fields } = context;
  const scalarFields = Object.fromEntries(Object.entries(fields).filter(([, value]) =>
    typeof value === "string" || typeof value === "number" || typeof value === "boolean"));
  console.error(redact(JSON.stringify({
    level: "error",
    timestamp: new Date().toISOString(),
    message,
    ...scalarFields,
    error: error === undefined ? undefined : describeError(error),
  })));
}
