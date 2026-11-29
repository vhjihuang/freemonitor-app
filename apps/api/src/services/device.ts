import { and, asc, desc, eq, gt, ilike, like, lt, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "../db";
import {
  deviceGroups,
  deviceStatusEnum,
  deviceTypeEnum,
  devices,
  metrics,
  type DeviceStatusValue,
  type DeviceTypeValue,
} from "../db/schema";
import { BusinessError } from "../lib/errors";
import type { DeviceCursorQuery, DeviceListQuery } from "../lib/schemas/device";

const DEVICE_LIST_DEFAULT_LIMIT = 10;
const DEVICE_LIST_MAX_LIMIT = 100;
const IP_ADDRESS_PATTERN = /^\d{1,3}(\.\d{1,3}){0,3}$/;
const DEVICE_LIST_FAILURE_MESSAGE = "获取设备列表失败，请稍后重试";
const DEVICE_DETAIL_FAILURE_MESSAGE = "获取设备详情失败，请稍后重试";

const DEVICE_SORT_COLUMNS = {
  name: devices.name,
  hostname: devices.hostname,
  ipAddress: devices.ipAddress,
  status: devices.status,
  type: devices.type,
  createdAt: devices.createdAt,
  updatedAt: devices.updatedAt,
} as const;

type DeviceSortField = keyof typeof DEVICE_SORT_COLUMNS;

type DeviceListOrder = {
  column: AnyPgColumn;
  direction: (expression: AnyPgColumn) => SQL;
};

export type DeviceListRow = {
  id: string;
  name: string;
  hostname: string;
  ipAddress: string;
  description: string | null;
  type: DeviceTypeValue | null;
  location: string | null;
  tags: string[] | null;
  status: DeviceStatusValue;
  createdAt: Date;
  deviceGroup: { id: string; name: string } | null;
};

export type DeviceListResult = DeviceListRow[];

export const deviceListSelection = {
  id: devices.id,
  name: devices.name,
  hostname: devices.hostname,
  ipAddress: devices.ipAddress,
  description: devices.description,
  type: devices.type,
  location: devices.location,
  tags: devices.tags,
  status: devices.status,
  createdAt: devices.createdAt,
  deviceGroup: sql<{ id: string; name: string } | null>`
    (
      select json_build_object('id', device_groups.id, 'name', device_groups.name)
      from device_groups
      where device_groups.id = "devices"."deviceGroupId"
    )
  `,
};

function buildDeviceSearchCondition(search: string): SQL | undefined {
  const textMatch = or(
    ilike(devices.name, `%${search}%`),
    ilike(devices.hostname, `%${search}%`),
    ilike(devices.ipAddress, `%${search}%`)
  );
  const isIpSearch = IP_ADDRESS_PATTERN.test(search);
  if (!isIpSearch) {
    return textMatch;
  }
  return or(textMatch, like(devices.ipAddress, `${search}%`), eq(devices.ipAddress, search));
}

function buildDeviceListConditions(userId: string, query: DeviceListQuery): (SQL | undefined)[] {
  const conditions: (SQL | undefined)[] = [eq(devices.userId, userId), eq(devices.isActive, true)];
  if (query.search) {
    conditions.push(buildDeviceSearchCondition(query.search));
  }
  if (query.status && query.status !== "all") {
    conditions.push(eq(devices.status, query.status as DeviceStatusValue));
  }
  if (query.deviceGroupId) {
    conditions.push(eq(devices.deviceGroupId, query.deviceGroupId));
  }
  if (query.type && query.type !== "all") {
    conditions.push(eq(devices.type, query.type as DeviceTypeValue));
  }
  return conditions;
}

function assertDeviceFilterValue(value: string | undefined, allowedValues: readonly string[]): void {
  const isValueAllowed = value === undefined || value === "all" || allowedValues.includes(value);
  if (!isValueAllowed) {
    throw new BusinessError("INTERNAL_SERVER_ERROR", DEVICE_LIST_FAILURE_MESSAGE, 500);
  }
}

function isDeviceSortField(sortBy: string): sortBy is DeviceSortField {
  return sortBy in DEVICE_SORT_COLUMNS;
}

function resolveDeviceListOrder(query: DeviceListQuery): DeviceListOrder {
  const sortBy = query.sortBy;
  const sortOrder = query.sortOrder;
  if (sortBy !== undefined && sortOrder !== undefined && isDeviceSortField(sortBy)) {
    const isDirectionValid = sortOrder === "asc" || sortOrder === "desc";
    if (!isDirectionValid) {
      throw new BusinessError("INTERNAL_SERVER_ERROR", DEVICE_LIST_FAILURE_MESSAGE, 500);
    }
    return {
      column: DEVICE_SORT_COLUMNS[sortBy],
      direction: sortOrder === "asc" ? asc : desc,
    };
  }
  return { column: devices.createdAt, direction: desc };
}

function resolveDeviceListLimit(limit: number | undefined): number {
  const isLimitValid = limit !== undefined && limit > 0 && limit <= DEVICE_LIST_MAX_LIMIT;
  return isLimitValid ? limit : DEVICE_LIST_DEFAULT_LIMIT;
}

async function queryDeviceRows(
  conditions: (SQL | undefined)[],
  order: DeviceListOrder,
  limitCount: number
): Promise<DeviceListRow[]> {
  return db
    .select(deviceListSelection)
    .from(devices)
    .where(and(...conditions))
    .orderBy(order.direction(order.column))
    .limit(limitCount);
}

export async function listDevices(userId: string, query: DeviceListQuery): Promise<DeviceListResult> {
  assertDeviceFilterValue(query.status, deviceStatusEnum.enumValues);
  assertDeviceFilterValue(query.type, deviceTypeEnum.enumValues);
  const conditions = buildDeviceListConditions(userId, query);
  const order = resolveDeviceListOrder(query);
  const limitCount = resolveDeviceListLimit(query.limit);
  return queryDeviceRows(conditions, order, limitCount);
}

type DeviceCursorAnchor = {
  id: string;
  sortValue: unknown;
};

function resolveDeviceCursorOrder(query: DeviceCursorQuery): DeviceListOrder {
  if (isDeviceSortField(query.sortBy)) {
    return {
      column: DEVICE_SORT_COLUMNS[query.sortBy],
      direction: query.sortOrder === "asc" ? asc : desc,
    };
  }
  return { column: devices.createdAt, direction: desc };
}

async function queryDeviceCursorAnchor(
  userId: string,
  cursorId: string,
  order: DeviceListOrder
): Promise<DeviceCursorAnchor | undefined> {
  const rows = await db
    .select({ id: devices.id, sortValue: order.column })
    .from(devices)
    .where(and(eq(devices.userId, userId), eq(devices.isActive, true), eq(devices.id, cursorId)))
    .limit(1);
  return rows[0];
}

function buildDeviceCursorCondition(
  anchorRow: DeviceCursorAnchor,
  order: DeviceListOrder,
  isAscending: boolean
): SQL | undefined {
  const sortComparison = isAscending ? gt : lt;
  const idComparison = isAscending ? gt : lt;
  return or(
    sortComparison(order.column, anchorRow.sortValue as never),
    and(eq(order.column, anchorRow.sortValue as never), idComparison(devices.id, anchorRow.id))
  );
}

export type DeviceCursorResult = {
  items: DeviceListRow[];
  nextCursor: string | null;
  hasMore: boolean;
};

export async function listDevicesByCursor(
  userId: string,
  query: DeviceCursorQuery
): Promise<DeviceCursorResult> {
  assertDeviceFilterValue(query.status, deviceStatusEnum.enumValues);
  assertDeviceFilterValue(query.type, deviceTypeEnum.enumValues);
  const conditions = buildDeviceListConditions(userId, query);
  const order = resolveDeviceCursorOrder(query);
  if (query.cursor) {
    const anchorRow = await queryDeviceCursorAnchor(userId, query.cursor, order);
    if (!anchorRow) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    conditions.push(buildDeviceCursorCondition(anchorRow, order, query.sortOrder === "asc"));
  }
  const rows = await queryDeviceRows(conditions, order, query.limit + 1);
  const hasMore = rows.length > query.limit;
  const items = hasMore ? rows.slice(0, query.limit) : rows;
  const lastItem = items[items.length - 1];
  const nextCursor = hasMore && lastItem !== undefined ? lastItem.id : null;
  return { items, nextCursor, hasMore };
}

export type DeviceDetailRow = typeof devices.$inferSelect & {
  deviceGroup: typeof deviceGroups.$inferSelect | null;
  metrics: (typeof metrics.$inferSelect)[];
};

export async function getDeviceDetail(userId: string, deviceId: string): Promise<DeviceDetailRow> {
  const deviceRows = await db
    .select()
    .from(devices)
    .where(and(eq(devices.id, deviceId), eq(devices.userId, userId), eq(devices.isActive, true)))
    .limit(1);
  const deviceRow = deviceRows[0];
  if (!deviceRow) {
    throw new BusinessError("INTERNAL_SERVER_ERROR", DEVICE_DETAIL_FAILURE_MESSAGE, 500);
  }
  const [deviceGroupRows, metricRows] = await Promise.all([
    deviceRow.deviceGroupId === null
      ? Promise.resolve([])
      : db.select().from(deviceGroups).where(eq(deviceGroups.id, deviceRow.deviceGroupId)).limit(1),
    db
      .select()
      .from(metrics)
      .where(eq(metrics.deviceId, deviceId))
      .orderBy(desc(metrics.timestamp))
      .limit(1),
  ]);
  return {
    ...deviceRow,
    deviceGroup: deviceGroupRows[0] ?? null,
    metrics: metricRows,
  };
}
