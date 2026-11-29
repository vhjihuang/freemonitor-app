import { and, count, eq } from "drizzle-orm";
import { db } from "../db";
import { alerts, devices } from "../db/schema";

const DEVICE_ACCESS_CACHE_TTL_MS = 60000;
const DEVICE_ACCESS_CACHE_MAX_SIZE = 1000;

type DeviceAccessCacheEntry = {
  hasAccess: boolean;
  expiry: number;
};

const deviceAccessCache = new Map<string, DeviceAccessCacheEntry>();

function buildDeviceAccessCacheKey(userId: string, deviceId: string): string {
  return `${userId}:${deviceId}`;
}

function evictExpiredDeviceAccessEntries(): void {
  const now = Date.now();
  for (const [cacheKey, cacheEntry] of deviceAccessCache) {
    if (cacheEntry.expiry <= now) {
      deviceAccessCache.delete(cacheKey);
    }
  }
}

function storeDeviceAccessResult(userId: string, deviceId: string, hasAccess: boolean): void {
  if (deviceAccessCache.size >= DEVICE_ACCESS_CACHE_MAX_SIZE) {
    evictExpiredDeviceAccessEntries();
  }
  deviceAccessCache.set(buildDeviceAccessCacheKey(userId, deviceId), {
    hasAccess,
    expiry: Date.now() + DEVICE_ACCESS_CACHE_TTL_MS,
  });
}

export async function validateDeviceAccess(userId: string, deviceId: string): Promise<boolean> {
  const cacheKey = buildDeviceAccessCacheKey(userId, deviceId);
  const cachedEntry = deviceAccessCache.get(cacheKey);
  if (cachedEntry !== undefined && cachedEntry.expiry > Date.now()) {
    return cachedEntry.hasAccess;
  }
  const accessRows = await db
    .select({ rowCount: count() })
    .from(devices)
    .where(and(eq(devices.id, deviceId), eq(devices.userId, userId), eq(devices.isActive, true)));
  const hasAccess = (accessRows[0]?.rowCount ?? 0) > 0;
  storeDeviceAccessResult(userId, deviceId, hasAccess);
  return hasAccess;
}

export async function validateAlertAccess(userId: string, alertId: string): Promise<boolean> {
  const alertRows = await db
    .select({ id: alerts.id })
    .from(alerts)
    .where(and(eq(alerts.id, alertId), eq(alerts.userId, userId)))
    .limit(1);
  return alertRows.length > 0;
}

export function clearDeviceAccessCacheForUser(userId: string): void {
  const userPrefix = `${userId}:`;
  for (const cacheKey of deviceAccessCache.keys()) {
    if (cacheKey.startsWith(userPrefix)) {
      deviceAccessCache.delete(cacheKey);
    }
  }
}
