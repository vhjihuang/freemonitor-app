import { and, asc, count, desc, eq, gt, gte, lt, lte, or, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "../db";
import { devices, metricHistory, metrics } from "../db/schema";
import { BusinessError } from "../lib/errors";
import type { MetricCursorQuery, MetricListQuery } from "../lib/schemas/metric";

const DEVICE_RELATION_SELECT = {
  id: devices.id,
  name: devices.name,
  hostname: devices.hostname,
  ipAddress: devices.ipAddress,
};

const METRIC_ROW_SELECTION = {
  id: metrics.id,
  deviceId: metrics.deviceId,
  cpu: metrics.cpu,
  memory: metrics.memory,
  disk: metrics.disk,
  timestamp: metrics.timestamp,
  networkIn: metrics.networkIn,
  networkOut: metrics.networkOut,
  uptime: metrics.uptime,
  temperature: metrics.temperature,
  custom: metrics.custom,
  device: DEVICE_RELATION_SELECT,
};

const METRIC_HISTORY_ROW_SELECTION = {
  id: metricHistory.id,
  deviceId: metricHistory.deviceId,
  cpu: metricHistory.cpu,
  memory: metricHistory.memory,
  disk: metricHistory.disk,
  timestamp: metricHistory.timestamp,
  networkIn: metricHistory.networkIn,
  networkOut: metricHistory.networkOut,
  uptime: metricHistory.uptime,
  temperature: metricHistory.temperature,
  custom: metricHistory.custom,
  aggregationLevel: metricHistory.aggregationLevel,
  device: DEVICE_RELATION_SELECT,
};

const METRIC_SORT_COLUMNS = {
  cpu: metrics.cpu,
  memory: metrics.memory,
  disk: metrics.disk,
  timestamp: metrics.timestamp,
} as const;

const METRIC_HISTORY_SORT_COLUMNS = {
  cpu: metricHistory.cpu,
  memory: metricHistory.memory,
  disk: metricHistory.disk,
  timestamp: metricHistory.timestamp,
} as const;

type MetricSortColumns = typeof METRIC_SORT_COLUMNS | typeof METRIC_HISTORY_SORT_COLUMNS;

type MetricSortField = keyof typeof METRIC_SORT_COLUMNS;

type MetricOrder = {
  column: AnyPgColumn;
  direction: (expression: AnyPgColumn) => SQL;
};

type MetricDeviceRelationRow = {
  id: string;
  name: string;
  hostname: string;
  ipAddress: string;
};

export type MetricListRow = typeof metrics.$inferSelect & {
  device: MetricDeviceRelationRow;
};

export type MetricHistoryRow = typeof metricHistory.$inferSelect & {
  device: MetricDeviceRelationRow;
};

function isMetricSortField(sortBy: string, sortColumns: MetricSortColumns): sortBy is MetricSortField {
  return sortBy in sortColumns;
}

function resolveMetricOrder(sortBy: string, sortOrder: string, sortColumns: MetricSortColumns): MetricOrder {
  const column = isMetricSortField(sortBy, sortColumns)
    ? sortColumns[sortBy]
    : sortColumns.timestamp;
  return { column, direction: sortOrder === "asc" ? asc : desc };
}

function buildMetricTimeRange(
  timestampColumn: AnyPgColumn,
  startTime: string | undefined,
  endTime: string | undefined
): SQL | undefined {
  const rangeConditions: SQL[] = [];
  if (startTime) {
    const startDate = new Date(startTime);
    if (Number.isNaN(startDate.getTime())) {
      throw new BusinessError("BAD_REQUEST", "无效的开始时间格式", 400);
    }
    rangeConditions.push(gte(timestampColumn, startDate));
  }
  if (endTime) {
    const endDate = new Date(endTime);
    if (Number.isNaN(endDate.getTime())) {
      throw new BusinessError("BAD_REQUEST", "无效的结束时间格式", 400);
    }
    rangeConditions.push(lte(timestampColumn, endDate));
  }
  return rangeConditions.length > 0 ? and(...rangeConditions) : undefined;
}

function buildMetricConditions(
  userId: string,
  query: { deviceId?: string; startTime?: string; endTime?: string },
  deviceIdColumn: typeof metrics.deviceId | typeof metricHistory.deviceId,
  timestampColumn: AnyPgColumn
): SQL[] {
  const conditions: SQL[] = [eq(devices.userId, userId), eq(devices.isActive, true)];
  if (query.deviceId) {
    conditions.push(eq(deviceIdColumn, query.deviceId));
  }
  const timeRange = buildMetricTimeRange(timestampColumn, query.startTime, query.endTime);
  if (timeRange !== undefined) {
    conditions.push(timeRange);
  }
  return conditions;
}

async function queryMetricPageRows(
  conditions: SQL[],
  order: MetricOrder,
  limitCount: number,
  offsetCount: number
) {
  return db
    .select(METRIC_ROW_SELECTION)
    .from(metrics)
    .innerJoin(devices, eq(metrics.deviceId, devices.id))
    .where(and(...conditions))
    .orderBy(order.direction(order.column))
    .offset(offsetCount)
    .limit(limitCount);
}

async function queryMetricTotalRows(conditions: SQL[]): Promise<number> {
  const totalRows = await db
    .select({ rowCount: count() })
    .from(metrics)
    .innerJoin(devices, eq(metrics.deviceId, devices.id))
    .where(and(...conditions));
  return totalRows[0]?.rowCount ?? 0;
}

async function queryMetricHistoryRows(conditions: SQL[], order: MetricOrder, limitCount: number) {
  return db
    .select(METRIC_HISTORY_ROW_SELECTION)
    .from(metricHistory)
    .innerJoin(devices, eq(metricHistory.deviceId, devices.id))
    .where(and(...conditions))
    .orderBy(order.direction(order.column))
    .limit(limitCount);
}

async function queryMetricHistoryTotalRows(conditions: SQL[]): Promise<number> {
  const totalRows = await db
    .select({ rowCount: count() })
    .from(metricHistory)
    .innerJoin(devices, eq(metricHistory.deviceId, devices.id))
    .where(and(...conditions));
  return totalRows[0]?.rowCount ?? 0;
}

export async function listMetrics(
  userId: string,
  query: MetricListQuery
): Promise<{ data: (MetricListRow | MetricHistoryRow)[]; total: number; page: number; limit: number }> {
  const order = resolveMetricOrder(query.sortBy, query.sortOrder, METRIC_SORT_COLUMNS);
  const realtimeConditions = buildMetricConditions(userId, query, metrics.deviceId, metrics.timestamp);
  const realtimeRows = await queryMetricPageRows(
    realtimeConditions,
    order,
    query.limit,
    (query.page - 1) * query.limit
  );
  const realtimeTotal = await queryMetricTotalRows(realtimeConditions);
  let data: (MetricListRow | MetricHistoryRow)[] = realtimeRows;
  let total = realtimeTotal;
  const needsHistoryRows = realtimeRows.length < query.limit && (query.startTime || !query.endTime);
  if (needsHistoryRows) {
    const remainingCount = query.limit - realtimeRows.length;
    const historyOrder = resolveMetricOrder(query.sortBy, query.sortOrder, METRIC_HISTORY_SORT_COLUMNS);
    const historyConditions = buildMetricConditions(userId, query, metricHistory.deviceId, metricHistory.timestamp);
    const [historyRows, historyTotal] = await Promise.all([
      queryMetricHistoryRows(historyConditions, historyOrder, remainingCount),
      queryMetricHistoryTotalRows(historyConditions),
    ]);
    data = [...realtimeRows, ...historyRows];
    total = realtimeTotal + historyTotal;
  }
  return { data, total, page: query.page, limit: query.limit };
}

type MetricCursorAnchor = {
  id: string;
  sortValue: unknown;
};

function buildMetricCursorCondition(
  anchorRow: MetricCursorAnchor,
  order: MetricOrder,
  isAscending: boolean
): SQL {
  const sortComparison = isAscending ? gt : lt;
  const idComparison = isAscending ? gt : lt;
  return or(
    sortComparison(order.column, anchorRow.sortValue as never),
    and(eq(order.column, anchorRow.sortValue as never), idComparison(metrics.id, anchorRow.id))
  ) as SQL;
}

export type MetricCursorResult = {
  items: MetricListRow[];
  nextCursor: string | null;
  hasMore: boolean;
};

export async function listMetricsByCursor(
  userId: string,
  query: MetricCursorQuery
): Promise<MetricCursorResult> {
  const order = resolveMetricOrder(query.sortBy, query.sortOrder, METRIC_SORT_COLUMNS);
  const conditions = buildMetricConditions(userId, query, metrics.deviceId, metrics.timestamp);
  if (query.cursor) {
    const anchorRows = await db
      .select({ id: metrics.id, sortValue: order.column })
      .from(metrics)
      .innerJoin(devices, eq(metrics.deviceId, devices.id))
      .where(and(...conditions, eq(metrics.id, query.cursor)))
      .limit(1);
    const anchorRow = anchorRows[0];
    if (anchorRow === undefined) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    conditions.push(buildMetricCursorCondition(anchorRow, order, query.sortOrder === "asc"));
  }
  const rows = await queryMetricPageRows(conditions, order, query.limit + 1, 0);
  const hasMore = rows.length > query.limit;
  const items = hasMore ? rows.slice(0, query.limit) : rows;
  const lastItem = items[items.length - 1];
  const nextCursor = hasMore && lastItem !== undefined ? lastItem.id : null;
  return { items, nextCursor, hasMore };
}
