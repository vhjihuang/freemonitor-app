import { randomUUID } from "node:crypto";
import { eq, inArray, like } from "drizzle-orm";
import { hashPasswordWithScrypt } from "../auth/adapter";
import { db } from "./index";
import {
  alerts,
  authAccount,
  authUser,
  devices,
  metrics,
  users,
} from "./schema";

const SEED_TRACE_ID = randomUUID();
const SEED_EMAIL = process.env.SEED_EMAIL ?? "demo@example.com";
const SEED_PASSWORD = process.env.SEED_PASSWORD ?? "Freemonitor123!";
const SEED_USER_NAME = "Demo User";
const SEED_USER_ROLE = "ADMIN";
const METRIC_STEP_MINUTES = 5;
const METRIC_WINDOW_HOURS = 24;
const INSERT_CHUNK_SIZE = 400;
const DEVICE_IDS = ["seed-device-web-01", "seed-device-db-01", "seed-device-router-01"];

type DeviceRow = typeof devices.$inferInsert;
type MetricRow = typeof metrics.$inferInsert;
type AlertRow = typeof alerts.$inferInsert;

type MetricProfile = {
  deviceId: string;
  cpuBase: number;
  memoryBase: number;
  diskBase: number;
  isOffline: boolean;
};

const METRIC_PROFILES: MetricProfile[] = [
  { deviceId: DEVICE_IDS[0], cpuBase: 38, memoryBase: 61, diskBase: 44, isOffline: false },
  { deviceId: DEVICE_IDS[1], cpuBase: 72, memoryBase: 84, diskBase: 78, isOffline: false },
  { deviceId: DEVICE_IDS[2], cpuBase: 0, memoryBase: 0, diskBase: 0, isOffline: true },
];

function logSeed(message: string, details: Record<string, unknown>): void {
  console.log(JSON.stringify({
    level: "info",
    scope: "seed",
    traceId: SEED_TRACE_ID,
    message,
    ...details,
  }));
}

function buildDevices(userId: string, now: Date): DeviceRow[] {
  const offlineSeen = new Date(now.getTime() - 2 * 60 * 60 * 1000);
  return [
    {
      id: DEVICE_IDS[0],
      name: "生产应用服务器",
      hostname: "ubuntu-prod-01",
      ipAddress: "10.0.1.11",
      description: "承载前端与 API 的宿主机",
      status: "ONLINE",
      type: "SERVER",
      location: "机房 A / 机柜 03",
      tags: ["production", "web"],
      lastSeen: now,
      userId,
      updatedAt: now,
    },
    {
      id: DEVICE_IDS[1],
      name: "数据库主节点",
      hostname: "db-master-01",
      ipAddress: "10.0.1.21",
      description: "Postgres 主库，内存占用持续偏高",
      status: "DEGRADED",
      type: "SERVER",
      location: "机房 A / 机柜 05",
      tags: ["production", "database"],
      lastSeen: now,
      userId,
      updatedAt: now,
    },
    {
      id: DEVICE_IDS[2],
      name: "边缘路由",
      hostname: "edge-router-01",
      ipAddress: "10.0.2.1",
      description: "分支出口路由，链路中断",
      status: "OFFLINE",
      type: "ROUTER",
      location: "机房 B / 入口",
      tags: ["network", "edge"],
      lastSeen: offlineSeen,
      userId,
      updatedAt: now,
    },
  ];
}

function buildDeviceMetrics(profile: MetricProfile, now: Date): MetricRow[] {
  const rows: MetricRow[] = [];
  const totalPoints = (METRIC_WINDOW_HOURS * 60) / METRIC_STEP_MINUTES;
  const stepMilliseconds = METRIC_STEP_MINUTES * 60 * 1000;
  for (let i = 0; i <= totalPoints; i += 1) {
    const timestamp = new Date(now.getTime() - (totalPoints - i) * stepMilliseconds);
    const wave = Math.sin(i / 6);
    const jitter = Math.random() * 6 - 3;
    if (profile.isOffline) {
      rows.push({
        id: randomUUID(),
        deviceId: profile.deviceId,
        cpu: 0,
        memory: 0,
        disk: 0,
        timestamp,
        networkIn: 0,
        networkOut: 0,
        uptime: 0,
      });
      continue;
    }
    rows.push({
      id: randomUUID(),
      deviceId: profile.deviceId,
      cpu: Number((profile.cpuBase + wave * 9 + jitter).toFixed(2)),
      memory: Number((profile.memoryBase + wave * 4 + jitter / 2).toFixed(2)),
      disk: Number((profile.diskBase + i * 0.01).toFixed(2)),
      timestamp,
      networkIn: Number((820 + wave * 120 + Math.random() * 60).toFixed(2)),
      networkOut: Number((430 + wave * 70 + Math.random() * 40).toFixed(2)),
      uptime: 86400 * 12 + i * 300,
      temperature: Number((46 + wave * 3).toFixed(2)),
    });
  }
  return rows;
}

function hoursAgo(now: Date, hours: number): Date {
  return new Date(now.getTime() - hours * 60 * 60 * 1000);
}

function buildAlerts(now: Date): AlertRow[] {
  const defined: Array<Omit<AlertRow, "id" | "createdAt" | "updatedAt" | "deviceId"> & {
    deviceIndex: number;
    hoursAgo: number;
  }> = [
    { deviceIndex: 1, hoursAgo: 1, type: "MEMORY", severity: "CRITICAL", status: "UNACKNOWLEDGED", isResolved: false, message: "内存使用率达到 92%，超过阈值 90%" },
    { deviceIndex: 1, hoursAgo: 2, type: "CPU", severity: "ERROR", status: "ACKNOWLEDGED", isResolved: false, message: "CPU 使用率持续 15 分钟高于 80%" },
    { deviceIndex: 2, hoursAgo: 2, type: "OFFLINE", severity: "CRITICAL", status: "UNACKNOWLEDGED", isResolved: false, message: "设备心跳中断超过 10 分钟" },
    { deviceIndex: 0, hoursAgo: 4, type: "DISK", severity: "WARNING", status: "IN_PROGRESS", isResolved: false, message: "磁盘使用率达到 78%，建议清理日志" },
    { deviceIndex: 0, hoursAgo: 6, type: "CPU", severity: "WARNING", status: "RESOLVED", isResolved: true, message: "CPU 使用率短时冲高至 76%", solutionType: "restart_service", resolveComment: "重启应用进程后恢复正常" },
    { deviceIndex: 1, hoursAgo: 8, type: "NETWORK", severity: "ERROR", status: "RESOLVED", isResolved: true, message: "入站带宽超过 1Gbps 持续 5 分钟", solutionType: "traffic_shift", resolveComment: "切换备用链路后恢复" },
    { deviceIndex: 0, hoursAgo: 10, type: "MEMORY", severity: "INFO", status: "RESOLVED", isResolved: true, message: "内存占用率回到 60% 以下", solutionType: "auto", resolveComment: "自动恢复" },
    { deviceIndex: 2, hoursAgo: 12, type: "OFFLINE", severity: "ERROR", status: "RESOLVED", isResolved: true, message: "设备离线 3 分钟后恢复", solutionType: "auto", resolveComment: "链路抖动，已自动重连" },
    { deviceIndex: 1, hoursAgo: 15, type: "DISK", severity: "WARNING", status: "ACKNOWLEDGED", isResolved: false, message: "WAL 目录增长过快" },
    { deviceIndex: 0, hoursAgo: 18, type: "CUSTOM", severity: "INFO", status: "RESOLVED", isResolved: true, message: "部署完成，版本 v1.3.0", solutionType: "auto", resolveComment: "发布成功" },
    { deviceIndex: 1, hoursAgo: 20, type: "CPU", severity: "INFO", status: "RESOLVED", isResolved: true, message: "慢查询数量回落至正常范围", solutionType: "auto", resolveComment: "索引优化生效" },
    { deviceIndex: 0, hoursAgo: 22, type: "NETWORK", severity: "WARNING", status: "RESOLVED", isResolved: true, message: "出站带宽达到 600Mbps", solutionType: "auto", resolveComment: "流量自然回落" },
  ];
  return defined.map((item, index) => {
    const createdAt = hoursAgo(now, item.hoursAgo);
    const acknowledgedAt = item.status === "UNACKNOWLEDGED" ? null : createdAt;
    const resolvedAt = item.isResolved ? hoursAgo(now, item.hoursAgo - 0.5) : null;
    return {
      id: `seed-alert-${String(index + 1).padStart(2, "0")}`,
      deviceId: DEVICE_IDS[item.deviceIndex],
      message: item.message,
      type: item.type,
      severity: item.severity,
      status: item.status,
      isResolved: item.isResolved,
      createdAt,
      updatedAt: resolvedAt ?? acknowledgedAt ?? createdAt,
      acknowledgedAt,
      resolvedAt,
      acknowledgeComment: acknowledgedAt ? "值班人员已确认" : null,
      resolveComment: item.resolveComment ?? null,
      solutionType: item.solutionType ?? null,
      metadata: { source: "seed", rule: item.type },
    };
  });
}

async function ensureSeedUser(): Promise<string> {
  const [existing] = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.email, SEED_EMAIL))
    .limit(1);
  if (existing) {
    return existing.id;
  }
  const id = randomUUID();
  const now = new Date();
  const passwordHash = hashPasswordWithScrypt(SEED_PASSWORD);
  await db.insert(users).values({
    id,
    email: SEED_EMAIL,
    password: passwordHash,
    name: SEED_USER_NAME,
    role: SEED_USER_ROLE,
    isActive: true,
    updatedAt: now,
  });
  await db.insert(authUser).values({
    id,
    name: SEED_USER_NAME,
    email: SEED_EMAIL,
    emailVerified: true,
    createdAt: now,
    updatedAt: now,
    role: SEED_USER_ROLE,
  });
  await db.insert(authAccount).values({
    id: randomUUID(),
    accountId: id,
    providerId: "credential",
    userId: id,
    password: passwordHash,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

async function clearSeedData(): Promise<void> {
  await db.delete(alerts).where(like(alerts.id, "seed-alert-%"));
  await db.delete(metrics).where(inArray(metrics.deviceId, DEVICE_IDS));
  await db.delete(devices).where(inArray(devices.id, DEVICE_IDS));
}

async function insertMetricRows(rows: MetricRow[]): Promise<void> {
  for (let offset = 0; offset < rows.length; offset += INSERT_CHUNK_SIZE) {
    await db.insert(metrics).values(rows.slice(offset, offset + INSERT_CHUNK_SIZE));
  }
}

async function runSeed(): Promise<void> {
  const now = new Date();
  const userId = await ensureSeedUser();
  await clearSeedData();
  await db.insert(devices).values(buildDevices(userId, now));
  const metricRows = METRIC_PROFILES.flatMap((profile) => buildDeviceMetrics(profile, now));
  await insertMetricRows(metricRows);
  await db.insert(alerts).values(buildAlerts(now));
  logSeed("seed completed", {
    email: SEED_EMAIL,
    userId,
    devices: DEVICE_IDS.length,
    metrics: metricRows.length,
    alerts: 12,
  });
}

runSeed()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(JSON.stringify({
      level: "error",
      scope: "seed",
      traceId: SEED_TRACE_ID,
      message: "seed failed",
      error: error instanceof Error ? error.message : String(error),
    }));
    process.exit(1);
  });
