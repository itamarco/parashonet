import { after } from "next/server";
import { propagateAttributes, startActiveObservation } from "@langfuse/tracing";
import type { LangfuseSpanProcessor } from "@langfuse/otel";
import { logError } from "./logger";

// ---------------------------------------------------------------------------
// Langfuse tracing. Turned on only when LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY
// are set (see instrumentation.ts). With no keys, every helper here is a no-op.
// ---------------------------------------------------------------------------

/** instrumentation.ts and the route bundles are separate modules, so share the processor via globalThis. */
const PROCESSOR_KEY = Symbol.for("parashonet.langfuseSpanProcessor");
type Global = { [PROCESSOR_KEY]?: LangfuseSpanProcessor };

export function isTracingConfigured(): boolean {
  return Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY);
}

export function setSpanProcessor(processor: LangfuseSpanProcessor): void {
  (globalThis as Global)[PROCESSOR_KEY] = processor;
}

/**
 * Sends buffered spans after the response is sent. Serverless functions can be
 * frozen right after responding, so without this, traces may be lost.
 */
function flushAfterResponse(): void {
  const processor = (globalThis as Global)[PROCESSOR_KEY];
  if (!processor) return;
  after(async () => {
    try {
      await processor.forceFlush();
    } catch (error) {
      logError("Flushing Langfuse traces failed", { error });
    }
  });
}

export type TraceOptions = {
  /** Trace and root observation name, verb first (e.g. "generate-story"). Keep it stable. */
  name: string;
  /** What a reviewer needs at a glance: the user's request, not raw function args. */
  input: unknown;
  /** Groups the story and its revisions into one session. */
  sessionId?: string;
  /** Client IP, sent as the Langfuse user id so traces and sessions can be filtered by IP. */
  userId?: string;
  metadata?: Record<string, string>;
};

/**
 * Runs one LLM request as a Langfuse trace: a root span with readable input and output,
 * and the AI SDK generation nested under it.
 */
export async function traced<T>(options: TraceOptions, fn: () => Promise<T>): Promise<T> {
  if (!(globalThis as Global)[PROCESSOR_KEY]) return fn();
  flushAfterResponse();
  return propagateAttributes(
    {
      traceName: options.name,
      sessionId: options.sessionId,
      userId: options.userId,
      tags: [options.name],
      metadata: options.metadata,
    },
    () =>
      startActiveObservation(options.name, async (span) => {
        span.update({ input: options.input });
        const output = await fn();
        span.update({ output });
        return output;
      }),
  );
}
