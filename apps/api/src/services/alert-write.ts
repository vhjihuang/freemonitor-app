import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../db";
import { alerts, devices } from "../db/schema";
import { BusinessError } from "../lib/errors";
import type {
  AcknowledgeAlertBody,
  BulkAcknowledgeAlertBody,
  BulkResolveAlertBody,
  CreateAlertBody,
  ResolveAlertBody,
} from "../lib/schemas/alert-body";

const ALERT_CREATE_DEVICE_NOT_FOUND_MESSAGE = "设备不存在或无权访问 not found";
const ALERT_NOT_FOUND_MESSAGE = "告警不存在或无权访问 not found";
const ALERT_BULK_MAX_ACKNOWLEDGE_COUNT = 100;
const ALERT_BULK_MAX_RESOLVE_COUNT = 50;
const ALERT_ACKNOWLEDGED_STATUSES = ["ACKNOWLEDGED", "IN_PROGRESS"] as const;

type AlertRow = typeof alerts.$inferSelect;

function toAlertInvalidStatusMessage(alertIds: string[]): string {
  return `以下告警状态无效，只有已确认或处理中的告警才能被解决: ${alertIds.join(", ")}`;
}

function toAlertMissingMessage(alertIds: string[]): string {
  return `以下告警不存在或无权访问: ${alertIds.join(", ")} not found`;
}

async function findOwnedAlertRow(
  userId: string,
  alertId: string
): Promise<AlertRow | undefined> {
  const alertRows = await db
    .select()
    .from(alerts)
    .innerJoin(devices, eq(alerts.deviceId, devices.id))
    .where(
      and(
        eq(alerts.id, alertId),
        eq(devices.userId, userId),
        eq(devices.isActive, true)
      )
    )
    .limit(1);
  return alertRows[0]?.alerts;
}

async function findOwnedAlertRows(userId: string, alertIds: string[]): Promise<AlertRow[]> {
  const alertRows = await db
    .select({ alert: alerts })
    .from(alerts)
    .innerJoin(devices, eq(alerts.deviceId, devices.id))
    .where(
      and(
        inArray(alerts.id, alertIds),
        eq(devices.userId, userId),
        eq(devices.isActive, true)
      )
    );
  return alertRows.map((row) => row.alert);
}

function collectMissingAlertIds(alertIds: string[], foundAlertRows: AlertRow[]): string[] {
  const foundAlertIdSet = new Set(foundAlertRows.map((alertRow) => alertRow.id));
  return alertIds.filter((alertId) => !foundAlertIdSet.has(alertId));
}

function collectInvalidStatusAlertIds(foundAlertRows: AlertRow[]): string[] {
  return foundAlertRows
    .filter(
      (alertRow) =>
        !(ALERT_ACKNOWLEDGED_STATUSES as readonly string[]).includes(alertRow.status)
    )
    .map((alertRow) => alertRow.id);
}

export async function createAlert(userId: string, body: CreateAlertBody): Promise<AlertRow> {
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
      throw new BusinessError("NOT_FOUND", ALERT_CREATE_DEVICE_NOT_FOUND_MESSAGE, 404);
    }
    if (body.type === undefined) {
      throw new BusinessError("INTERNAL_SERVER_ERROR", "Invalid alert data", 500);
    }
    const insertedRows = await db
      .insert(alerts)
      .values({
        id: randomUUID(),
        deviceId: body.deviceId,
        message: body.message,
        severity: body.severity,
        type: body.type,
        status: "UNACKNOWLEDGED",
        updatedAt: new Date(),
      })
      .returning();
    const insertedRow = insertedRows[0];
    if (insertedRow === undefined) {
      throw new BusinessError("INTERNAL_SERVER_ERROR", "创建告警失败", 500);
    }
    return insertedRow;
  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    throw new BusinessError(
      "INTERNAL_SERVER_ERROR",
      error instanceof Error ? error.message : "创建告警失败",
      500
    );
  }
}

export async function acknowledgeAlert(
  userId: string,
  alertId: string,
  body: AcknowledgeAlertBody
): Promise<AlertRow> {
  const alertRow = await findOwnedAlertRow(userId, alertId);
  if (alertRow === undefined) {
    throw new BusinessError("NOT_FOUND", ALERT_NOT_FOUND_MESSAGE, 404);
  }
  const updatedRows = await db
    .update(alerts)
    .set({
      status: "ACKNOWLEDGED",
      acknowledgedAt: new Date(),
      acknowledgedBy: userId,
      acknowledgeComment: body.comment,
      updatedAt: new Date(),
    })
    .where(eq(alerts.id, alertId))
    .returning();
  const updatedRow = updatedRows[0];
  if (updatedRow === undefined) {
    throw new BusinessError("INTERNAL_SERVER_ERROR", "告警确认失败", 500);
  }
  return updatedRow;
}

export async function bulkAcknowledgeAlerts(
  userId: string,
  body: BulkAcknowledgeAlertBody
): Promise<AlertRow[]> {
  if (body.alertIds.length > ALERT_BULK_MAX_ACKNOWLEDGE_COUNT) {
    throw new BusinessError("BAD_REQUEST", "单次最多确认100条告警记录", 400);
  }
  const foundAlertRows = await findOwnedAlertRows(userId, body.alertIds);
  const missingAlertIds = collectMissingAlertIds(body.alertIds, foundAlertRows);
  if (missingAlertIds.length > 0) {
    throw new BusinessError("NOT_FOUND", toAlertMissingMessage(missingAlertIds), 404);
  }
  await db
    .update(alerts)
    .set({
      status: "ACKNOWLEDGED",
      acknowledgedAt: new Date(),
      acknowledgedBy: userId,
      acknowledgeComment: body.comment,
      updatedAt: new Date(),
    })
    .where(inArray(alerts.id, body.alertIds));
  const resultRows = await db.select().from(alerts).where(inArray(alerts.id, body.alertIds));
  return resultRows;
}

export async function resolveAlert(
  userId: string,
  alertId: string,
  body: ResolveAlertBody
): Promise<AlertRow> {
  const alertRow = await findOwnedAlertRow(userId, alertId);
  if (alertRow === undefined) {
    throw new BusinessError("NOT_FOUND", ALERT_NOT_FOUND_MESSAGE, 404);
  }
  const hasResolvableStatus = (ALERT_ACKNOWLEDGED_STATUSES as readonly string[]).includes(
    alertRow.status
  );
  if (!hasResolvableStatus) {
    throw new BusinessError("BAD_REQUEST", "只有已确认或处理中的告警才能被解决", 400);
  }
  const updatedRows = await db
    .update(alerts)
    .set({
      status: "RESOLVED",
      isResolved: true,
      resolvedAt: new Date(),
      resolvedBy: userId,
      solutionType: body.solutionType,
      resolveComment: body.comment,
      updatedAt: new Date(),
    })
    .where(eq(alerts.id, alertId))
    .returning();
  const updatedRow = updatedRows[0];
  if (updatedRow === undefined) {
    throw new BusinessError("INTERNAL_SERVER_ERROR", "告警解决失败", 500);
  }
  return updatedRow;
}

export async function bulkResolveAlerts(
  userId: string,
  body: BulkResolveAlertBody
): Promise<AlertRow[]> {
  if (body.alertIds.length > ALERT_BULK_MAX_RESOLVE_COUNT) {
    throw new BusinessError("BAD_REQUEST", "单次最多解决50条告警记录", 400);
  }
  const foundAlertRows = await findOwnedAlertRows(userId, body.alertIds);
  const missingAlertIds = collectMissingAlertIds(body.alertIds, foundAlertRows);
  if (missingAlertIds.length > 0) {
    throw new BusinessError("NOT_FOUND", toAlertMissingMessage(missingAlertIds), 404);
  }
  const invalidStatusAlertIds = collectInvalidStatusAlertIds(foundAlertRows);
  if (invalidStatusAlertIds.length > 0) {
    throw new BusinessError("BAD_REQUEST", toAlertInvalidStatusMessage(invalidStatusAlertIds), 400);
  }
  await db
    .update(alerts)
    .set({
      status: "RESOLVED",
      isResolved: true,
      resolvedAt: new Date(),
      resolvedBy: userId,
      solutionType: body.solutionType,
      resolveComment: body.comment,
      updatedAt: new Date(),
    })
    .where(inArray(alerts.id, body.alertIds));
  const resultRows = await db.select().from(alerts).where(inArray(alerts.id, body.alertIds));
  return resultRows;
}
