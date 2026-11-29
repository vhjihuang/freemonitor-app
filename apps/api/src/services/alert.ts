import { and, asc, count, desc, eq, gt, gte, ilike, inArray, lt, lte, or, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "../db";
import { alerts, devices } from "../db/schema";
import { BusinessError } from "../lib/errors";
import type { AlertCursorQuery, AlertListQuery } from "../lib/schemas/alert-query";

const DEVICE_RELATION_SELECT = {
  id: devices.id,
  name: devices.name,
  hostname: devices.hostname,
  ipAddress: devices.ipAddress,
};

const ALERT_ROW_SELECTION = {
  id: alerts.id,
  deviceId: alerts.deviceId,
  message: alerts.message,
  createdAt: alerts.createdAt,
  type: alerts.type,
  isResolved: alerts.isResolved,
  resolvedAt: alerts.resolvedAt,
  acknowledgedAt: alerts.acknowledgedAt,
  metadata: alerts.metadata,
  userId: alerts.userId,
  updatedAt: alerts.updatedAt,
  severity: alerts.severity,
  acknowledgeComment: alerts.acknowledgeComment,
  acknowledgedBy: alerts.acknowledgedBy,
  status: alerts.status,
  resolveComment: alerts.resolveComment,
  resolvedBy: alerts.resolvedBy,
  solutionType: alerts.solutionType,
  device: DEVICE_RELATION_SELECT,
};

const ALERT_ORDER_COLUMNS = {
  severity: alerts.severity,
  type: alerts.type,
  deviceName: devices.name,
  createdAt: alerts.createdAt,
} as const;

type AlertSortField = keyof typeof ALERT_ORDER_COLUMNS;

type AlertOrder = {
  column: AnyPgColumn;
  direction: (expression: AnyPgColumn) => SQL;
};

type AlertFilterQuery = {
  severityIn?: string[];
  severitySingle?: string;
  deviceId?: string;
  deviceName?: string;
  type?: string;
  isResolved?: boolean;
  isResolvedFlag?: string;
  status?: string;
  startTime?: string;
  endTime?: string;
};

export type AlertListRow = typeof alerts.$inferSelect & {
  device: {
    id: string;
    name: string;
    hostname: string;
    ipAddress: string;
  };
};

export type AlertStatsRow = {
  severity: string;
  alertCount: number;
};

function isAlertSortField(sortBy: string): sortBy is AlertSortField {
  return sortBy in ALERT_ORDER_COLUMNS;
}

function resolveAlertOrder(sortBy: string, sortOrder: string): AlertOrder {
  const column = isAlertSortField(sortBy) ? ALERT_ORDER_COLUMNS[sortBy] : alerts.createdAt;
  return { column, direction: sortOrder === "asc" ? asc : desc };
}

function buildAlertTimeRange(
  startTime: string | undefined,
  endTime: string | undefined
): SQL | undefined {
  const rangeConditions: SQL[] = [];
  if (startTime) {
    const startDate = new Date(startTime);
    if (Number.isNaN(startDate.getTime())) {
      throw new BusinessError("BAD_REQUEST", "无效的开始时间格式", 400);
    }
    rangeConditions.push(gte(alerts.createdAt, startDate));
  }
  if (endTime) {
    const endDate = new Date(endTime);
    if (Number.isNaN(endDate.getTime())) {
      throw new BusinessError("BAD_REQUEST", "无效的结束时间格式", 400);
    }
    rangeConditions.push(lte(alerts.createdAt, endDate));
  }
  return rangeConditions.length > 0 ? and(...rangeConditions) : undefined;
}

function buildAlertConditions(userId: string, query: AlertFilterQuery): SQL[] {
  const conditions: SQL[] = [eq(devices.userId, userId), eq(devices.isActive, true)];
  if (query.severityIn !== undefined) {
    conditions.push(inArray(alerts.severity, query.severityIn as never));
  }
  if (query.severitySingle !== undefined) {
    conditions.push(eq(alerts.severity, query.severitySingle as never));
  }
  if (query.deviceId) {
    conditions.push(eq(alerts.deviceId, query.deviceId));
  }
  if (query.deviceName) {
    conditions.push(ilike(devices.name, `%${query.deviceName}%`));
  }
  if (query.type) {
    conditions.push(eq(alerts.type, query.type as never));
  }
  if (query.isResolved !== undefined) {
    conditions.push(eq(alerts.isResolved, query.isResolved));
  }
  if (query.isResolvedFlag !== undefined) {
    conditions.push(eq(alerts.isResolved, query.isResolvedFlag === "true"));
  }
  const hasResolvedFilter = query.isResolved !== undefined || query.isResolvedFlag !== undefined;
  if (!hasResolvedFilter && query.status) {
    if (query.status === "resolved") {
      conditions.push(eq(alerts.isResolved, true));
    } else if (query.status === "unacknowledged") {
      conditions.push(eq(alerts.status, "UNACKNOWLEDGED"));
    } else if (query.status === "acknowledged") {
      conditions.push(eq(alerts.status, "ACKNOWLEDGED"));
    } else if (query.status === "in_progress") {
      conditions.push(eq(alerts.status, "IN_PROGRESS"));
    }
  }
  const timeRange = buildAlertTimeRange(query.startTime, query.endTime);
  if (timeRange !== undefined) {
    conditions.push(timeRange);
  }
  return conditions;
}

async function queryAlertPageRows(conditions: SQL[], order: AlertOrder, limitCount: number, offsetCount: number) {
  return db
    .select(ALERT_ROW_SELECTION)
    .from(alerts)
    .innerJoin(devices, eq(alerts.deviceId, devices.id))
    .where(and(...conditions))
    .orderBy(order.direction(order.column))
    .offset(offsetCount)
    .limit(limitCount);
}

async function queryAlertTotalRows(conditions: SQL[]): Promise<number> {
  const totalRows = await db
    .select({ rowCount: count() })
    .from(alerts)
    .innerJoin(devices, eq(alerts.deviceId, devices.id))
    .where(and(...conditions));
  return totalRows[0]?.rowCount ?? 0;
}

async function queryAlertStatsRows(conditions: SQL[]): Promise<AlertStatsRow[]> {
  const statRows = await db
    .select({ severity: alerts.severity, rowCount: count(alerts.id) })
    .from(alerts)
    .innerJoin(devices, eq(alerts.deviceId, devices.id))
    .where(and(...conditions))
    .groupBy(alerts.severity);
  return statRows.map((row) => ({ severity: row.severity, alertCount: row.rowCount }));
}

export async function listAlerts(
  userId: string,
  query: AlertListQuery
): Promise<{
  data: AlertListRow[];
  total: number;
  page: number;
  limit: number;
  stats: { _count: { id: number }; severity: string }[];
}> {
  const order = resolveAlertOrder(query.sortBy, query.sortOrder);
  const conditions = buildAlertConditions(userId, query);
  const [rows, total, statRows] = await Promise.all([
    queryAlertPageRows(conditions, order, query.limit, (query.page - 1) * query.limit),
    queryAlertTotalRows(conditions),
    queryAlertStatsRows(conditions),
  ]);
  return {
    data: rows,
    total,
    page: query.page,
    limit: query.limit,
    stats: statRows.map((row) => ({ _count: { id: row.alertCount }, severity: row.severity })),
  };
}

type AlertCursorAnchor = {
  id: string;
  sortValue: unknown;
};

function buildAlertCursorCondition(
  anchorRow: AlertCursorAnchor,
  order: AlertOrder,
  isAscending: boolean
): SQL {
  const sortComparison = isAscending ? gt : lt;
  const idComparison = isAscending ? gt : lt;
  return or(
    sortComparison(order.column, anchorRow.sortValue as never),
    and(eq(order.column, anchorRow.sortValue as never), idComparison(alerts.id, anchorRow.id))
  ) as SQL;
}

export async function listAlertsByCursor(
  userId: string,
  query: AlertCursorQuery
): Promise<{
  items: AlertListRow[];
  nextCursor: string | null;
  hasMore: boolean;
  stats: { severity: string; _count: { id: number } }[];
}> {
  const order = resolveAlertOrder(query.sortBy, query.sortOrder);
  const conditions = buildAlertConditions(userId, query);
  if (query.cursor) {
    const anchorRows = await db
      .select({ id: alerts.id, sortValue: order.column })
      .from(alerts)
      .innerJoin(devices, eq(alerts.deviceId, devices.id))
      .where(and(...conditions, eq(alerts.id, query.cursor)))
      .limit(1);
    const anchorRow = anchorRows[0];
    if (anchorRow === undefined) {
      const statRows = await queryAlertStatsRows(conditions);
      return {
        items: [],
        nextCursor: null,
        hasMore: false,
        stats: statRows.map((row) => ({ severity: row.severity, _count: { id: row.alertCount } })),
      };
    }
    conditions.push(buildAlertCursorCondition(anchorRow, order, query.sortOrder === "asc"));
  }
  const rows = await queryAlertPageRows(conditions, order, query.limit + 1, 0);
  const hasMore = rows.length > query.limit;
  const items = hasMore ? rows.slice(0, query.limit) : rows;
  const lastItem = items[items.length - 1];
  const nextCursor = hasMore && lastItem !== undefined ? lastItem.id : null;
  const statRows = await queryAlertStatsRows(conditions);
  return {
    items,
    nextCursor,
    hasMore,
    stats: statRows.map((row) => ({ severity: row.severity, _count: { id: row.alertCount } })),
  };
}
