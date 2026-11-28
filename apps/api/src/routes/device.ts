import { Hono } from "hono";
import { BusinessError } from "../lib/errors";
import { deviceListQuerySchema } from "../lib/schemas/device";
import { listDevices } from "../services/device";

const DEV_USER_ID = "cmfqn1ylt00003zqng31cyqtj";

export const deviceRoutes = new Hono().get("/devices", async (context) => {
  const parsedQuery = deviceListQuerySchema.safeParse(context.req.query());
  if (!parsedQuery.success) {
    const message = parsedQuery.error.issues.map((issue) => issue.message).join("; ");
    throw new BusinessError("VALIDATION_ERROR", message, 400);
  }
  const data = await listDevices(DEV_USER_ID, parsedQuery.data);
  return context.json({
    success: true,
    statusCode: 200,
    message: "Success",
    data,
    path: context.req.path,
  });
});
