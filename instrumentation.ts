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
