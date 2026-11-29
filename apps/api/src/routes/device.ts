import { Hono } from "hono";
import { BusinessError } from "../lib/errors";
import { deviceCursorQuerySchema, deviceListQuerySchema } from "../lib/schemas/device";
import { getDeviceDetail, listDevices, listDevicesByCursor } from "../services/device";

const DEV_USER_ID = "cmfqn1ylt00003zqng31cyqtj";

function parseQueryListMessage(issues: { message: string }[]): string {
  return issues.map((issue) => issue.message).join("; ");
}

function toSuccessResponse(
  context: { req: { path: string } },
  data: unknown
): {
  success: boolean;
  statusCode: number;
  message: string;
  data: unknown;
  path: string;
} {
  return {
    success: true,
    statusCode: 200,
    message: "Success",
    data,
    path: context.req.path,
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
  });
