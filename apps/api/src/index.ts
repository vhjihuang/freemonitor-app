import { serve } from "@hono/node-server";
import type { Server as NodeHttpServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { BusinessError, toErrorResponse } from "./lib/errors";
import { createLogger, requestTraceStorage } from "./lib/logger";
import { authRoutes } from "./routes/auth";
import { deviceRoutes } from "./routes/device";
import { initializeWebSocketGateway } from "./ws/gateway";

type AppEnvironment = {
  Variables: {
    traceId: string;
  };
};

const app = new Hono<AppEnvironment>();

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

app.get("/health", (context) => context.json({ status: "ok" }));

app.route("/api/v1", deviceRoutes);
app.route("/api/v1", authRoutes);

const port = Number(process.env.PORT) || 3002;

const server = serve({ fetch: app.fetch, port }, (info) => {
  createLogger("http").info("server started", { port: info.port });
});

initializeWebSocketGateway(server as NodeHttpServer);
