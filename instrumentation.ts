import type { Instrumentation } from "next";
import { logError } from "./lib/logger";

/**
 * Runs once per server instance. Sets up Langfuse tracing for AI SDK calls when
 * LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY are set; otherwise does nothing.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (!process.env.LANGFUSE_PUBLIC_KEY || !process.env.LANGFUSE_SECRET_KEY) return;

  const [{ registerTelemetry }, { LangfuseSpanProcessor }, { LangfuseVercelAiSdkIntegration }, { NodeTracerProvider }, { setSpanProcessor }] =
    await Promise.all([
      import("ai"),
      import("@langfuse/otel"),
      import("@langfuse/vercel-ai-sdk"),
      import("@opentelemetry/sdk-trace-node"),
      import("./lib/tracing"),
    ]);

  const processor = new LangfuseSpanProcessor({
    // Keeps local and preview traces out of production dashboards.
    environment: process.env.LANGFUSE_TRACING_ENVIRONMENT ?? process.env.VERCEL_ENV ?? "development",
    release: process.env.VERCEL_GIT_COMMIT_SHA,
  });
  new NodeTracerProvider({ spanProcessors: [processor] }).register();
  setSpanProcessor(processor);
  registerTelemetry(new LangfuseVercelAiSdkIntegration());
}

/** Covers server rendering, actions and other failures outside the API wrapper. */
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  logError("Unhandled Next.js server error", {
    error, method: request.method, path: request.path.split("?")[0],
    route: context.routePath, routeType: context.routeType,
    digest: typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined,
  });
};
