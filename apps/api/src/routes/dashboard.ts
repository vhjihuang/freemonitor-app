import { Hono } from "hono";
import { getSessionFromCookieHeader } from "../auth/adapter";
import { requireSessionUser } from "../auth/require-session-user";
import { BusinessError } from "../lib/errors";
import { getDashboardStats, getDeviceStatusTrend, getSystemHealth } from "../services/dashboard";

const HEALTH_ALLOWED_ROLES = new Set(["ADMIN", "OPERATOR"]);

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

export const dashboardRoutes = new Hono()
  .get("/dashboard/stats", async (context) => {
    const user = await requireSessionUser(context.req.header("cookie"));
    const data = await getDashboardStats(user.id);
    return context.json(toSuccessResponse(context, data));
  })
  .get("/dashboard/trend", async (context) => {
    const data = await getDeviceStatusTrend(context.req.query("timeRange"));
    return context.json(toSuccessResponse(context, data));
  })
  .get("/dashboard/health", async (context) => {
    const session = await getSessionFromCookieHeader(context.req.header("cookie"));
    const hasHealthAccess = session !== null && HEALTH_ALLOWED_ROLES.has(session.user.role);
    if (!hasHealthAccess) {
      throw new BusinessError("FORBIDDEN", "Forbidden resource", 403);
    }
    const data = await getSystemHealth();
    return context.json(toSuccessResponse(context, data));
  });
