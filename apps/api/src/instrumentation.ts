import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from "@opentelemetry/semantic-conventions";
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http";
import { ExpressInstrumentation } from "@opentelemetry/instrumentation-express";
import { IORedisInstrumentation } from "@opentelemetry/instrumentation-ioredis";

// Only initialize if tracing is enabled (Railway sets OTEL_EXPORTER_OTLP_ENDPOINT)
if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT || process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT) {
  const sdk = new NodeSDK({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: process.env.OTEL_SERVICE_NAME ?? "al-ahmadi-api",
      [ATTR_SERVICE_VERSION]: process.env.OTEL_SERVICE_VERSION ?? "1.0.0",
    }),
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [
      getNodeAutoInstrumentations({
        // Disable fs and other noisy instrumentations
        "@opentelemetry/instrumentation-fs": { enabled: false },
        // HTTP instrumentation for outgoing requests
        "@opentelemetry/instrumentation-http": {
          enabled: true,
        },
        // Express instrumentation
        "@opentelemetry/instrumentation-express": { enabled: true },
        // ioredis instrumentation
        "@opentelemetry/instrumentation-ioredis": { enabled: true },
      }),
      // Explicit HTTP instrumentation with custom config
      new HttpInstrumentation({
        // Ignore health check endpoints to reduce noise
        ignoreIncomingRequestHook: (req) => {
          const url = req.url || "";
          return url === "/healthz" || url === "/readyz";
        },
      }),
    ],
  });

  sdk.start();
  console.info("OpenTelemetry SDK initialized");

  // Graceful shutdown
  process.on("SIGTERM", () => {
    sdk.shutdown().catch(console.error);
  });
  process.on("SIGINT", () => {
    sdk.shutdown().catch(console.error);
  });
} else {
  console.info("OpenTelemetry tracing disabled (OTEL_EXPORTER_OTLP_ENDPOINT not set)");
}

// Re-export for potential manual instrumentation
export { trace, context, SpanStatusCode } from "@opentelemetry/api";