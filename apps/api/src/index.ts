import { serve } from "@hono/node-server";
import type { Server as NodeHttpServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { BusinessError, toErrorResponse } from "./lib/errors";
import { runMigrations } from "./db/run-migrations";
import { createLogger, requestTraceStorage } from "./lib/logger";
import { resolveAllowedOrigins } from "./lib/allowed-origins";
import { isProductionRuntime } from "./lib/is-production-runtime";
import { authRoutes } from "./routes/auth";
import { dashboardRoutes } from "./routes/dashboard";
import { deviceRoutes } from "./routes/device";
import { initializeWebSocketGateway } from "./ws/gateway";

const ALLOWED_ORIGINS = resolveAllowedOrigins(process.env.CORS_ORIGIN);

type AppEnvironment = {
  Variables: {
    traceId: string;
  };
};

const app = new Hono<AppEnvironment>();

app.use(cors({
  origin: ALLOWED_ORIGINS,
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
  credentials: true,
  maxAge: 3600,
}));

app.use(async (context, next) => {
  const traceId = randomUUID();
  context.set("traceId", traceId);
  await requestTraceStorage.run({ traceId }, next);
});

app.use(async (context, next) => {
  const startTime = Date.now();
  await next();
  const durationMs = Date.now() - startTime;
  createLogger("http").info("request completed", {
    method: context.req.method,
    path: context.req.path,
    status: context.res.status,
    durationMs,
  });
});

app.onError((error, context) => {
  const traceId = context.get("traceId");
  const status = (error instanceof BusinessError ? error.status : 500) as ContentfulStatusCode;
  return context.json(toErrorResponse(error, traceId), status);
});

export const routeApp = app
  .get("/health", (context) => context.json({ status: "ok" }))
  .route("/api/v1", dashboardRoutes)
  .route("/api/v1", deviceRoutes)
  .route("/api/v1", authRoutes);

export type AppType = typeof routeApp;

const port = Number(process.env.PORT) || 3002;
const bootTraceId = randomUUID();
const bootLogger = createLogger("http");

function describeError(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) {
    return { error: String(error) };
  }
  const cause = (error as { cause?: unknown }).cause;
  if (cause instanceof Error) {
    const databaseError = cause as Error & {
      code?: string;
      detail?: string;
      hint?: string;
    };
    return {
      error: error.message,
      cause: databaseError.message,
      code: databaseError.code,
      detail: databaseError.detail,
      hint: databaseError.hint,
    };
  }
  return { error: error.message };
}

bootLogger.info("server boot", {
  traceId: bootTraceId,
  port,
  nodeVersion: process.version,
  isProduction: isProductionRuntime(),
  hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
  hasAuthSecret: Boolean(process.env.BETTER_AUTH_SECRET),
});

if (isProductionRuntime() && !process.env.BETTER_AUTH_SECRET) {
  bootLogger.error("BETTER_AUTH_SECRET is required in production", {
    traceId: bootTraceId,
  });
  process.exit(1);
}

try {
  await runMigrations();
  bootLogger.info("migrations applied", { traceId: bootTraceId });
} catch (error: unknown) {
  bootLogger.error("migrations failed", {
    traceId: bootTraceId,
    ...describeError(error),
  });
  process.exit(1);
}

const server = serve(
  { fetch: app.fetch, port, hostname: "0.0.0.0" },
  (info) => {
    bootLogger.info("server started", { traceId: bootTraceId, port: info.port });
  },
);

initializeWebSocketGateway(server as NodeHttpServer);
