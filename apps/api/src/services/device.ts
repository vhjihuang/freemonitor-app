import { and, asc, desc, eq, ilike, like, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "../db";
import { devices, type DeviceStatusValue, type DeviceTypeValue } from "../db/schema";
import type { DeviceListQuery } from "../lib/schemas/device";

const DEVICE_LIST_DEFAULT_LIMIT = 10;
const DEVICE_LIST_MAX_LIMIT = 100;
const IP_ADDRESS_PATTERN = /^\d{1,3}(\.\d{1,3}){0,3}$/;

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

const deviceListSelection = {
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
    conditions.push(eq(devices.status, query.status));
  }
  if (query.deviceGroupId) {
    conditions.push(eq(devices.deviceGroupId, query.deviceGroupId));
  }
  if (query.type && query.type !== "all") {
    conditions.push(eq(devices.type, query.type));
  }
  return conditions;
}

function isDeviceSortField(sortBy: string): sortBy is DeviceSortField {
  return sortBy in DEVICE_SORT_COLUMNS;
}

function resolveSortDirection(sortOrder: "asc" | "desc"): (expression: AnyPgColumn) => SQL {
  return sortOrder === "asc" ? asc : desc;
}

function resolveDeviceListOrder(query: DeviceListQuery): DeviceListOrder {
  const sortBy = query.sortBy;
  const sortOrder = query.sortOrder;
  if (sortBy !== undefined && sortOrder !== undefined && isDeviceSortField(sortBy)) {
    return {
      column: DEVICE_SORT_COLUMNS[sortBy],
      direction: resolveSortDirection(sortOrder),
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
  const conditions = buildDeviceListConditions(userId, query);
  const order = resolveDeviceListOrder(query);
  const limitCount = resolveDeviceListLimit(query.limit);
  return queryDeviceRows(conditions, order, limitCount);
}
