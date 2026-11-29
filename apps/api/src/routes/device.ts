import { Hono } from "hono";
import { BusinessError } from "../lib/errors";
import { deviceCursorQuerySchema, deviceListQuerySchema, parseCreateDeviceBody, parseUpdateDeviceBody } from "../lib/schemas/device";
import { getDeviceDetail, listDevices, listDevicesByCursor } from "../services/device";
import { createDevice, softDeleteDevice, updateDevice } from "../services/device-write";

const DEV_USER_ID = "cmfqn1ylt00003zqng31cyqtj";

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

export const deviceRoutes = new Hono()
  .get("/devices", async (context) => {
    const parsedQuery = deviceListQuerySchema.safeParse(context.req.query());
    if (!parsedQuery.success) {
      throw new BusinessError("VALIDATION_ERROR", parseQueryListMessage(parsedQuery.error.issues), 400);
    }
    const data = await listDevices(DEV_USER_ID, parsedQuery.data);
    return context.json(toSuccessResponse(context, data));
  })
  .get("/devices/cursor", async (context) => {
    const parsedQuery = deviceCursorQuerySchema.safeParse(context.req.query());
    if (!parsedQuery.success) {
      throw new BusinessError("BAD_REQUEST", parseQueryListMessage(parsedQuery.error.issues), 400);
    }
    const data = await listDevicesByCursor(DEV_USER_ID, parsedQuery.data);
    return context.json(toSuccessResponse(context, data));
  })
  .get("/devices/:id", async (context) => {
    const data = await getDeviceDetail(DEV_USER_ID, context.req.param("id"));
    return context.json(toSuccessResponse(context, data));
  })
  .post("/devices", async (context) => {
    const payload = await context.req.json().catch(() => ({}));
    const body = parseCreateDeviceBody(payload);
    const data = await createDevice(DEV_USER_ID, body);
    return context.json(toSuccessResponse(context, data, 201), 201);
  })
  .patch("/devices/:id", async (context) => {
    const payload = await context.req.json().catch(() => ({}));
    const body = parseUpdateDeviceBody(payload);
    const data = await updateDevice(DEV_USER_ID, context.req.param("id"), body);
    return context.json(toSuccessResponse(context, data));
  })
  .delete("/devices/:id", async (context) => {
    const data = await softDeleteDevice(DEV_USER_ID, context.req.param("id"));
    return context.json(toSuccessResponse(context, data));
  });
