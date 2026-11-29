import { and, eq, or } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "../db";
import { deviceGroups, devices } from "../db/schema";
import { BusinessError } from "../lib/errors";
import type { DeviceCreateBody, DeviceUpdateBody } from "../lib/schemas/device";
import { deviceListSelection, type DeviceListRow } from "./device";

const DEVICE_CREATE_FAILURE_MESSAGE = "创建设备失败，请稍后重试";
const DEVICE_UPDATE_FAILURE_MESSAGE = "更新设备失败，请稍后重试";
const DEVICE_DELETE_FAILURE_MESSAGE = "删除设备失败，请稍后重试";
const DEVICE_ID_EMPTY_MESSAGE = "设备 ID 不能为空";

function toDeviceWriteFailureError(failureMessage: string): BusinessError {
  return new BusinessError("INTERNAL_SERVER_ERROR", failureMessage, 500);
}

function isDeviceIdEmpty(deviceId: string): boolean {
  return deviceId.trim().length === 0;
}

async function getDeviceWriteRow(deviceId: string): Promise<DeviceListRow> {
  const rows = await db
    .select(deviceListSelection)
    .from(devices)
    .where(eq(devices.id, deviceId))
    .limit(1);
  const row = rows[0];
  if (row === undefined) {
    throw toDeviceWriteFailureError(DEVICE_UPDATE_FAILURE_MESSAGE);
  }
  return row;
}

async function assertDeviceGroupExists(deviceGroupId: string): Promise<void> {
  const rows = await db
    .select({ id: deviceGroups.id })
    .from(deviceGroups)
    .where(and(eq(deviceGroups.id, deviceGroupId), eq(deviceGroups.isActive, true)))
    .limit(1);
  if (rows.length === 0) {
    throw toDeviceWriteFailureError(DEVICE_CREATE_FAILURE_MESSAGE);
  }
}

async function deleteInactiveDeviceConflict(
  userId: string,
  body: DeviceCreateBody
): Promise<void> {
  const conflictHostname = body.hostname || body.name;
  const conflictRows = await db
    .select({ id: devices.id })
    .from(devices)
    .where(
      and(
        eq(devices.userId, userId),
        eq(devices.isActive, false),
        or(eq(devices.ipAddress, body.ipAddress), eq(devices.hostname, conflictHostname))
      )
    )
    .limit(1);
  const conflictRow = conflictRows[0];
  if (conflictRow !== undefined) {
    await db.delete(devices).where(eq(devices.id, conflictRow.id));
  }
}

export async function createDevice(
  userId: string,
  body: DeviceCreateBody
): Promise<DeviceListRow> {
  try {
    if (body.deviceGroupId !== undefined && body.deviceGroupId !== null) {
      await assertDeviceGroupExists(body.deviceGroupId);
    }
    await deleteInactiveDeviceConflict(userId, body);
    const insertedRows = await db
      .insert(devices)
      .values({
        id: randomUUID(),
        name: body.name,
        hostname: body.hostname ?? body.name,
        ipAddress: body.ipAddress,
        description: body.description ?? null,
        type: body.type ?? null,
        location: body.location ?? null,
        tags: Array.isArray(body.tags) ? body.tags : [],
        userId,
        deviceGroupId: body.deviceGroupId ?? null,
        updatedAt: new Date(),
      })
      .returning({ id: devices.id });
    const insertedRow = insertedRows[0];
    if (insertedRow === undefined) {
      throw toDeviceWriteFailureError(DEVICE_CREATE_FAILURE_MESSAGE);
    }
    return await getDeviceWriteRow(insertedRow.id);
  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    throw toDeviceWriteFailureError(DEVICE_CREATE_FAILURE_MESSAGE);
  }
}

type DeviceUpdatePatch = Partial<typeof devices.$inferInsert>;

function buildDeviceUpdatePatch(device: typeof devices.$inferSelect, body: DeviceUpdateBody): DeviceUpdatePatch {
  const patch: DeviceUpdatePatch = {
    hostname: body.hostname || body.name || device.hostname,
    tags: body.tags ?? [],
    deviceGroupId: body.deviceGroupId ?? null,
    updatedAt: new Date(),
  };
  if (body.name !== undefined) {
    patch.name = body.name;
  }
  if (body.description !== undefined) {
    patch.description = body.description;
  }
  if (body.type !== undefined) {
    patch.type = body.type;
  }
  if (body.status !== undefined && body.status !== null) {
    patch.status = body.status;
  }
  if (body.ipAddress !== undefined) {
    patch.ipAddress = body.ipAddress;
  }
  if (body.location !== undefined) {
    patch.location = body.location;
  }
  return patch;
}

export async function updateDevice(
  userId: string,
  deviceId: string,
  body: DeviceUpdateBody
): Promise<DeviceListRow> {
  if (isDeviceIdEmpty(deviceId)) {
    throw new BusinessError("BAD_REQUEST", DEVICE_ID_EMPTY_MESSAGE, 400);
  }
  try {
    const hasNullRequiredField = body.name === null || body.ipAddress === null || body.status === null;
    if (hasNullRequiredField) {
      throw toDeviceWriteFailureError(DEVICE_UPDATE_FAILURE_MESSAGE);
    }
    const deviceRows = await db
      .select()
      .from(devices)
      .where(and(eq(devices.id, deviceId), eq(devices.userId, userId)))
      .limit(1);
    const device = deviceRows[0];
    if (device === undefined) {
      throw toDeviceWriteFailureError(DEVICE_UPDATE_FAILURE_MESSAGE);
    }
    const updatedRows = await db
      .update(devices)
      .set(buildDeviceUpdatePatch(device, body))
      .where(eq(devices.id, deviceId))
      .returning({ id: devices.id });
    const updatedRow = updatedRows[0];
    if (updatedRow === undefined) {
      throw toDeviceWriteFailureError(DEVICE_UPDATE_FAILURE_MESSAGE);
    }
    return await getDeviceWriteRow(updatedRow.id);
  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    throw toDeviceWriteFailureError(DEVICE_UPDATE_FAILURE_MESSAGE);
  }
}

export async function softDeleteDevice(
  userId: string,
  deviceId: string
): Promise<typeof devices.$inferSelect> {
  if (isDeviceIdEmpty(deviceId)) {
    throw new BusinessError("BAD_REQUEST", DEVICE_ID_EMPTY_MESSAGE, 400);
  }
  try {
    const deviceRows = await db
      .select({ id: devices.id })
      .from(devices)
      .where(and(eq(devices.id, deviceId), eq(devices.userId, userId)))
      .limit(1);
    if (deviceRows[0] === undefined) {
      throw toDeviceWriteFailureError(DEVICE_DELETE_FAILURE_MESSAGE);
    }
    const updatedRows = await db
      .update(devices)
      .set({ isActive: false, updatedAt: new Date() })
      .where(
        and(
          eq(devices.id, deviceId),
          eq(devices.userId, userId),
          eq(devices.isActive, true)
        )
      )
      .returning();
    const updatedRow = updatedRows[0];
    if (updatedRow === undefined) {
      throw toDeviceWriteFailureError(DEVICE_DELETE_FAILURE_MESSAGE);
    }
    return updatedRow;
  } catch (error) {
    if (error instanceof BusinessError) {
      throw error;
    }
    throw toDeviceWriteFailureError(DEVICE_DELETE_FAILURE_MESSAGE);
  }
}
