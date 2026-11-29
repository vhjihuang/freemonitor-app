import { and, count, eq, gte, asc } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { db } from "../db";
import { alerts, devices } from "../db/schema";

const STATS_CACHE_TTL_MS = 30000;
const LONG_CACHE_TTL_MS = 60000;
const TREND_MAX_DEVICES = 1000;
const DEFAULT_TIME_RANGE = "24h";
const DEFAULT_USER_ID = "cmfqn1ylt00003zqng31cyqtj";
const TIME_RANGE_TO_INTERVAL_MS: Record<string, number> = {
  "1h": 5 * 60 * 1000,
  "6h": 15 * 60 * 1000,
  "24h": 60 * 60 * 1000,
  "7d": 360 * 60 * 1000,
  "30d": 1440 * 60 * 1000,
};
const TIME_RANGE_TO_DURATION_MS: Record<string, number> = {
  "1h": 60 * 60 * 1000,
  "6h": 6 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

export type DashboardStats = {
  onlineDevices: number;
  offlineDevices: number;
  totalDevices: number;
  activeAlerts: number;
  lastUpdated: string;
};

export type DeviceStatusTrendResponse = {
  timeRange: string;
  startDate: string;
  endDate: string;
  data: Array<{
    timestamp: string;
    online: number;
    offline: number;
    degraded: number;
    unknown: number;
    maintenance: number;
  }>;
};

export type SystemHealthResponse = {
  database: {
    status: string;
    responseTime?: number;
    error?: string;
  };
  timestamp: string;
};

type CacheItem = {
  data: unknown;
  expiry: number;
};

const cacheStore = new Map<string, CacheItem>();

function readCache<T>(key: string): T | undefined {
  const item = cacheStore.get(key);
  if (item === undefined) {
    return undefined;
  }
  if (Date.now() > item.expiry) {
    cacheStore.delete(key);
    return undefined;
  }
  return item.data as T;
}

function writeCache(key: string, data: unknown, ttlMs: number): void {
  cacheStore.set(key, { data, expiry: Date.now() + ttlMs });
}

function resolveTimeRange(timeRange: string | undefined): string {
  const isKnownRange = timeRange !== undefined && timeRange in TIME_RANGE_TO_DURATION_MS;
  return isKnownRange ? (timeRange as string) : DEFAULT_TIME_RANGE;
}

function toEmptyStats(): DashboardStats {
  return {
    onlineDevices: 0,
    offlineDevices: 0,
    totalDevices: 0,
    activeAlerts: 0,
    lastUpdated: new Date().toISOString(),
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string";
}

export async function getDashboardStats(userId: string): Promise<DashboardStats> {
  const resolvedUserId = isNonEmptyString(userId) ? userId : DEFAULT_USER_ID;
  const cacheKey = `dashboard-stats-${resolvedUserId}`;
  const cachedStats = readCache<DashboardStats>(cacheKey);
  if (cachedStats !== undefined) {
    return cachedStats;
  }
  try {
    const statusRows = await db
      .select({ status: devices.status, deviceCount: count() })
      .from(devices)
      .where(and(eq(devices.isActive, true), eq(devices.userId, resolvedUserId)))
      .groupBy(devices.status);
    const activeAlertRows = await db
      .select({ alertCount: count() })
      .from(alerts)
      .innerJoin(devices, eq(alerts.deviceId, devices.id))
      .where(and(
        eq(alerts.isResolved, false),
        eq(devices.userId, resolvedUserId),
        eq(devices.isActive, true),
      ));
    const totalDevices = statusRows.reduce((total, row) => total + row.deviceCount, 0);
    const onlineDevices = statusRows.find((row) => row.status === "ONLINE")?.deviceCount ?? 0;
    const offlineDevices = statusRows.find((row) => row.status === "OFFLINE")?.deviceCount ?? 0;
    const stats: DashboardStats = {
      onlineDevices,
      offlineDevices,
      totalDevices,
      activeAlerts: activeAlertRows[0]?.alertCount ?? 0,
      lastUpdated: new Date().toISOString(),
    };
    writeCache(cacheKey, stats, STATS_CACHE_TTL_MS);
    return stats;
  } catch {
    return toEmptyStats();
  }
}

function createTimeIntervals(startDate: Date, endDate: Date, intervalMs: number): Date[] {
  const intervals: Date[] = [];
  let current = new Date(startDate);
  while (current < endDate) {
    intervals.push(new Date(current));
    current = new Date(current.getTime() + intervalMs);
  }
  return intervals;
}

function createEmptyTrendItem(timestamp: Date) {
  return {
    timestamp: timestamp.toISOString(),
    online: 0,
    offline: 0,
    degraded: 0,
    unknown: 0,
    maintenance: 0,
  };
}

function addStatusToTrendItem(
  trendItem: ReturnType<typeof createEmptyTrendItem>,
  status: string
): void {
  switch (status) {
    case "ONLINE":
      trendItem.online += 1;
      break;
    case "OFFLINE":
      trendItem.offline += 1;
      break;
    case "DEGRADED":
      trendItem.degraded += 1;
      break;
    case "MAINTENANCE":
      trendItem.maintenance += 1;
      break;
    default:
      trendItem.unknown += 1;
  }
}

function aggregateDeviceStatusTrend(
  deviceHistory: Array<{ id: string; status: string; lastSeen: Date }>,
  startDate: Date,
  endDate: Date,
  intervalMs: number
): DeviceStatusTrendResponse["data"] {
  const intervals = createTimeIntervals(startDate, endDate, intervalMs);
  const trendData = intervals.map(createEmptyTrendItem);
  const deviceGroups = new Map<string, Array<{ status: string; lastSeen: Date }>>();
  for (const item of deviceHistory) {
    const group = deviceGroups.get(item.id) ?? [];
    group.push({ status: item.status, lastSeen: item.lastSeen });
    deviceGroups.set(item.id, group);
  }
  deviceGroups.forEach((statuses) => {
    statuses.sort((first, second) => first.lastSeen.getTime() - second.lastSeen.getTime());
    const lastStatusByInterval = new Map<number, string>();
    for (const status of statuses) {
      const lastSeenTime = status.lastSeen.getTime();
      for (let intervalIndex = intervals.length - 1; intervalIndex >= 0; intervalIndex--) {
        if (lastSeenTime >= intervals[intervalIndex].getTime()) {
          lastStatusByInterval.set(intervalIndex, status.status);
          break;
        }
      }
    }
    lastStatusByInterval.forEach((status, intervalIndex) => {
      const trendItem = trendData[intervalIndex];
      if (trendItem !== undefined) {
        addStatusToTrendItem(trendItem, status);
      }
    });
  });
  return trendData;
}

export async function getDeviceStatusTrend(
  timeRange: string | undefined
): Promise<DeviceStatusTrendResponse> {
  const resolvedTimeRange = resolveTimeRange(timeRange);
  const now = new Date();
  const startDate = new Date(now.getTime() - TIME_RANGE_TO_DURATION_MS[resolvedTimeRange]);
  const cacheKey = `trend-${resolvedTimeRange}`;
  const cachedTrend = readCache<DeviceStatusTrendResponse>(cacheKey);
  if (cachedTrend !== undefined) {
    return cachedTrend;
  }
  try {
    const deviceHistory = await db
      .select({ id: devices.id, status: devices.status, lastSeen: devices.lastSeen })
      .from(devices)
      .where(and(gte(devices.lastSeen, startDate), sql`${devices.lastSeen} is not null`))
      .orderBy(asc(devices.lastSeen))
      .limit(TREND_MAX_DEVICES);
    const validHistory: Array<{ id: string; status: string; lastSeen: Date }> = [];
    for (const row of deviceHistory) {
      if (row.lastSeen !== null) {
        validHistory.push({ id: row.id, status: row.status, lastSeen: row.lastSeen });
      }
    }
    const trendData = aggregateDeviceStatusTrend(
      validHistory,
      startDate,
      now,
      TIME_RANGE_TO_INTERVAL_MS[resolvedTimeRange]
    );
    const result: DeviceStatusTrendResponse = {
      timeRange: resolvedTimeRange,
      startDate: startDate.toISOString(),
      endDate: now.toISOString(),
      data: trendData,
    };
    writeCache(cacheKey, result, LONG_CACHE_TTL_MS);
    return result;
  } catch {
    return {
      timeRange: resolvedTimeRange,
      startDate: new Date().toISOString(),
      endDate: new Date().toISOString(),
      data: [],
    };
  }
}

export async function getSystemHealth(): Promise<SystemHealthResponse> {
  const cacheKey = "system-health";
  const cachedHealth = readCache<SystemHealthResponse>(cacheKey);
  if (cachedHealth !== undefined) {
    return cachedHealth;
  }
  try {
    const dbStartTime = Date.now();
    await db.execute(sql`select 1`);
    const result: SystemHealthResponse = {
      database: {
        status: "healthy",
        responseTime: Date.now() - dbStartTime,
      },
      timestamp: new Date().toISOString(),
    };
    writeCache(cacheKey, result, LONG_CACHE_TTL_MS);
    return result;
  } catch (error) {
    return {
      database: {
        status: "unhealthy",
        error: error instanceof Error ? error.message : String(error),
      },
      timestamp: new Date().toISOString(),
    };
  }
}
