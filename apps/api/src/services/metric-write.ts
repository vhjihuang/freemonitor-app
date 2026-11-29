import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { devices, metrics } from "../db/schema";
import { BusinessError } from "../lib/errors";
import type { MetricCreateBody } from "../lib/schemas/metric";

const METRIC_CREATE_FAILURE_MESSAGE = "指标数据处理失败";
const METRIC_DEVICE_NOT_FOUND_MESSAGE = "设备不存在或无权访问 not found";

function toMetricCreateFailureError(): BusinessError {
  return new BusinessError("BUSINESS_RULE_VIOLATION", METRIC_CREATE_FAILURE_MESSAGE, 400);
}

export async function createMetric(
  userId: string,
  body: MetricCreateBody
): Promise<typeof metrics.$inferSelect> {
  try {
    const deviceRows = await db
      .select({ id: devices.id })
      .from(devices)
      .where(
        and(
          eq(devices.id, body.deviceId),
          eq(devices.userId, userId),
          eq(devices.isActive, true)
        )
      )
      .limit(1);
    if (deviceRows.length === 0) {
      throw new BusinessError("NOT_FOUND", METRIC_DEVICE_NOT_FOUND_MESSAGE, 404);
    }
    const insertedRows = await db
      .insert(metrics)
      .values({
        id: randomUUID(),
        deviceId: body.deviceId,
        cpu: body.cpu,
        memory: body.memory,
        disk: body.disk,
        timestamp: body.timestamp ? new Date(body.timestamp) : new Date(),
        networkIn: body.networkIn,
        networkOut: body.networkOut,
        uptime: body.uptime,
        temperature: body.temperature,
        custom: body.custom === undefined || body.custom === null ? null : body.custom,
      })
      .returning();
    const insertedRow = insertedRows[0];
    if (insertedRow === undefined) {
      throw toMetricCreateFailureError();
    }
    await db
      .update(devices)
      .set({ lastSeen: new Date(), status: "ONLINE", updatedAt: new Date() })
      .where(eq(devices.id, body.deviceId));
    return insertedRow;
  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    throw toMetricCreateFailureError();
  }
}
