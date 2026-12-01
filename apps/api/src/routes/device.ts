import { Hono } from "hono";
import { BusinessError } from "../lib/errors";
import { requireSessionUser } from "../auth/require-session-user";

const DEVICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isDeviceId(value: string): boolean {
  return DEVICE_ID_PATTERN.test(value);
}

function requireDeviceId(context: { req: { param: (name: string) => string } }): string {
  const deviceId = context.req.param("id");
  if (!isDeviceId(deviceId)) {
    throw new BusinessError("VALIDATION_FAILED", "设备标识格式不正确", 400);
  }
  return deviceId;
}
import { deviceCursorQuerySchema, deviceListQuerySchema, parseCreateDeviceBody, parseUpdateDeviceBody } from "../lib/schemas/device";
import { parseMetricCreateBody, parseMetricCursorQuery, parseMetricListQuery } from "../lib/schemas/metric";
import {
  parseAcknowledgeAlertBody,
  parseBulkAcknowledgeAlertBody,
  parseBulkResolveAlertBody,
  parseCreateAlertBody,
  parseResolveAlertBody,
} from "../lib/schemas/alert-body";
import {
  parseAlertCursorQuery,
  parseAlertListQuery,
} from "../lib/schemas/alert-query";
import { getDeviceDetail, listDevices, listDevicesByCursor } from "../services/device";
import { createDevice, softDeleteDevice, updateDevice } from "../services/device-write";
import { listMetrics, listMetricsByCursor } from "../services/metric";
import { createMetric } from "../services/metric-write";
import { listAlerts, listAlertsByCursor } from "../services/alert";
import {
  acknowledgeAlert,
  bulkAcknowledgeAlerts,
  bulkResolveAlerts,
  createAlert,
  resolveAlert,
} from "../services/alert-write";

const DEVICE_METRIC_ID_MISMATCH_MESSAGE = "设备ID不匹配";
const DEVICE_ALERT_ID_MISMATCH_MESSAGE = "设备ID不匹配";
const ALERT_RECENT_MAX_LIMIT = 50;
const ALERT_RECENT_DEFAULT_LIMIT = 10;

function parseQueryListMessage(issues: { message: string }[]): string {
  return issues.map((issue) => issue.message).join("; ");
}

function toSuccessResponse(
  context: { req: { path: string; header: (name: string) => string | undefined } },
  data: unknown,
  statusCode = 200
): {
  success: boolean;
  statusCode: number;
  message: string;
  data: unknown;
  timestamp: string;
  path: string;
  requestId: string | undefined;
} {
  return {
    success: true,
    statusCode,
    message: "Success",
    data,
    timestamp: new Date().toISOString(),
    path: context.req.path,
    requestId: context.req.header("x-request-id"),
  };
}

const requireDeviceUser = async (
  context: { req: { header: (name: string) => string | undefined }; set: (key: "userId", value: string) => void },
  next: () => Promise<void>
): Promise<void> => {
  const user = await requireSessionUser(context.req.header("cookie"));
  context.set("userId", user.id);
  await next();
};

export const deviceRoutes = new Hono<{ Variables: { userId: string } }>()
  .use("/devices", requireDeviceUser)
  .use("/devices/*", requireDeviceUser)
  .get("/devices", async (context) => {
    const parsedQuery = deviceListQuerySchema.safeParse(context.req.query());
    if (!parsedQuery.success) {
      throw new BusinessError("VALIDATION_ERROR", parseQueryListMessage(parsedQuery.error.issues), 400);
    }
    const data = await listDevices(context.get("userId"), parsedQuery.data);
    return context.json(toSuccessResponse(context, data));
  })
  .get("/devices/cursor", async (context) => {
    const parsedQuery = deviceCursorQuerySchema.safeParse(context.req.query());
    if (!parsedQuery.success) {
      throw new BusinessError("BAD_REQUEST", parseQueryListMessage(parsedQuery.error.issues), 400);
    }
    const data = await listDevicesByCursor(context.get("userId"), parsedQuery.data);
    return context.json(toSuccessResponse(context, data));
  })
  .get("/devices/:id", async (context) => {
    const data = await getDeviceDetail(context.get("userId"), context.req.param("id"));
    return context.json(toSuccessResponse(context, data));
  })
  .post("/devices", async (context) => {
    const payload = await context.req.json().catch(() => ({}));
    const body = parseCreateDeviceBody(payload);
    const data = await createDevice(context.get("userId"), body);
    return context.json(toSuccessResponse(context, data, 201), 201);
  })
  .patch("/devices/:id", async (context) => {
    const payload = await context.req
      .json<Record<string, unknown>>()
      .catch(() => ({}) as Record<string, unknown>);
    const body = parseUpdateDeviceBody(payload);
    const data = await updateDevice(context.get("userId"), requireDeviceId(context), body);
    return context.json(toSuccessResponse(context, data));
  })
  .delete("/devices/:id", async (context) => {
    const data = await softDeleteDevice(context.get("userId"), requireDeviceId(context));
    return context.json(toSuccessResponse(context, data));
  })
  .get("/devices/metrics/list", async (context) => {
    const query = parseMetricListQuery(context.req.query());
    const data = await listMetrics(context.get("userId"), query);
    return context.json(toSuccessResponse(context, data));
  })
  .get("/devices/metrics/cursor", async (context) => {
    const query = parseMetricCursorQuery(context.req.query());
    const data = await listMetricsByCursor(context.get("userId"), query);
    return context.json(toSuccessResponse(context, data));
  })
  .post("/devices/:id/metrics", async (context) => {
    const payload = await context.req.json().catch(() => ({}));
    const body = parseMetricCreateBody(payload);
    const hasMatchingDeviceId = context.req.param("id") === body.deviceId;
    if (!hasMatchingDeviceId) {
      throw new BusinessError("BAD_REQUEST", DEVICE_METRIC_ID_MISMATCH_MESSAGE, 400);
    }
    const data = await createMetric(context.get("userId"), body);
    return context.json(toSuccessResponse(context, data, 201), 201);
  })
  .get("/devices/alerts/list", async (context) => {
    const query = parseAlertListQuery(context.req.query(), context.req.queries("severity"));
    const data = await listAlerts(context.get("userId"), query);
    return context.json(toSuccessResponse(context, data));
  })
  .get("/devices/alerts/cursor", async (context) => {
    const query = parseAlertCursorQuery(context.req.query());
    const data = await listAlertsByCursor(context.get("userId"), query);
    return context.json(toSuccessResponse(context, data));
  })
  .get("/devices/alerts/recent", async (context) => {
    const recentLimitValue = Number(context.req.query("limit") ?? ALERT_RECENT_DEFAULT_LIMIT);
    const hasValidRecentLimit =
      Number.isFinite(recentLimitValue) && recentLimitValue > 0;
    const recentLimit = hasValidRecentLimit
      ? Math.min(recentLimitValue, ALERT_RECENT_MAX_LIMIT)
      : ALERT_RECENT_DEFAULT_LIMIT;
    const data = await listAlerts(context.get("userId"), {
      page: 1,
      limit: recentLimit,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    return context.json(toSuccessResponse(context, data));
  })
  .post("/devices/alerts/acknowledge/bulk", async (context) => {
    const payload = await context.req.json().catch(() => ({}));
    const body = parseBulkAcknowledgeAlertBody(payload);
    const data = await bulkAcknowledgeAlerts(context.get("userId"), body);
    return context.json(toSuccessResponse(context, data, 201), 201);
  })
  .post("/devices/alerts/resolve/bulk", async (context) => {
    const payload = await context.req.json().catch(() => ({}));
    const body = parseBulkResolveAlertBody(payload);
    const data = await bulkResolveAlerts(context.get("userId"), body);
    return context.json(toSuccessResponse(context, data, 201), 201);
  })
  .post("/devices/alerts/:alertId/acknowledge", async (context) => {
    const payload = await context.req
      .json<Record<string, unknown>>()
      .catch(() => ({}) as Record<string, unknown>);
    const body = parseAcknowledgeAlertBody(payload);
    const data = await acknowledgeAlert(context.get("userId"), context.req.param("alertId"), body);
    return context.json(toSuccessResponse(context, data, 201), 201);
  })
  .post("/devices/alerts/:alertId/resolve", async (context) => {
    const payload = await context.req
      .json<Record<string, unknown>>()
      .catch(() => ({}) as Record<string, unknown>);
    const body = parseResolveAlertBody(payload);
    const data = await resolveAlert(context.get("userId"), context.req.param("alertId"), body);
    return context.json(toSuccessResponse(context, data, 201), 201);
  })
  .post("/devices/:id/alerts", async (context) => {
    const payload = await context.req.json().catch(() => ({}));
    const body = parseCreateAlertBody(payload);
    const hasMatchingDeviceId = context.req.param("id") === body.deviceId;
    if (!hasMatchingDeviceId) {
      throw new BusinessError("BAD_REQUEST", DEVICE_ALERT_ID_MISMATCH_MESSAGE, 400);
    }
    const data = await createAlert(context.get("userId"), body);
    return context.json(toSuccessResponse(context, data, 201), 201);
  });
