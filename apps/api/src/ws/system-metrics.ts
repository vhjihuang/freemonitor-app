import os from "node:os";
import si from "systeminformation";

const CPU_LOAD_REFRESH_MS = 2000;
const GIB_BYTES = 1073741824;
const DEFAULT_METRICS_DEVICE_ID = "local-dev-machine";

export type SystemMetricsSnapshot = {
  cpuUsagePercent: number;
  memoryUsedPercent: number;
  diskUsedPercent: number;
  memoryUsedGb: number;
  memoryTotalGb: number;
  diskUsedGb: number;
  diskTotalGb: number;
  cpuModel: string;
  cpuCores: number;
  platform: string;
  hostname: string;
  uptimeHours: number;
  loadAverage: number;
  processCount: number;
  nodeVersion: string;
  diskInfo: DiskInfo[];
  timestamp: string;
};

export type DiskInfo = {
  filesystem: string;
  mount: string;
  totalGb: number;
  usedGb: number;
  percent: number;
};

export type DeviceMetricsBroadcast = {
  deviceId: string;
  cpu: number;
  memory: number;
  disk: number;
  networkIn?: number;
  networkOut?: number;
  timestamp: string;
};

export function toDeviceMetricsBroadcast(snapshot: SystemMetricsSnapshot): DeviceMetricsBroadcast {
  return {
    deviceId: process.env.METRICS_DEVICE_ID || DEFAULT_METRICS_DEVICE_ID,
    cpu: snapshot.cpuUsagePercent,
    memory: snapshot.memoryUsedPercent,
    disk: snapshot.diskUsedPercent,
    timestamp: snapshot.timestamp,
  };
}

let cachedCpuLoad: { currentLoad: number } | null = null;
let lastCpuLoadFetchTime = 0;

function toRoundedPercent(value: number): number {
  return Math.round(value * 10) / 10;
}

function isWindowsPlatform(): boolean {
  return process.platform === "win32";
}

async function resolveCpuUsagePercent(): Promise<number> {
  const now = Date.now();
  if (cachedCpuLoad !== null && now - lastCpuLoadFetchTime < CPU_LOAD_REFRESH_MS) {
    return cachedCpuLoad.currentLoad;
  }
  const currentLoad = await si.currentLoad();
  const usagePercent = currentLoad?.currentLoad ?? 0;
  cachedCpuLoad = { currentLoad: toRoundedPercent(usagePercent) };
  lastCpuLoadFetchTime = now;
  return cachedCpuLoad.currentLoad;
}

async function collectDiskInfos(): Promise<DiskInfo[]> {
  const diskLayout = await si.fsSize();
  return diskLayout.slice(0, 5).map((disk) => ({
    filesystem: disk.fs,
    mount: disk.mount,
    totalGb: Math.round(disk.size / GIB_BYTES * 10) / 10,
    usedGb: Math.round(disk.used / GIB_BYTES * 10) / 10,
    percent: toRoundedPercent(disk.use),
  }));
}

export async function collectSystemMetrics(): Promise<SystemMetricsSnapshot> {
  const cpuUsagePercent = await resolveCpuUsagePercent();
  const totalMemoryBytes = os.totalmem();
  const freeMemoryBytes = os.freemem();
  const usedMemoryBytes = totalMemoryBytes - freeMemoryBytes;
  const disks = await collectDiskInfos();
  const mainDisk = disks[0];
  return {
    cpuUsagePercent: toRoundedPercent(cpuUsagePercent),
    memoryUsedPercent: toRoundedPercent((usedMemoryBytes / totalMemoryBytes) * 100),
    diskUsedPercent: mainDisk === undefined ? 0 : mainDisk.percent,
    memoryUsedGb: Math.round((usedMemoryBytes / GIB_BYTES) * 10) / 10,
    memoryTotalGb: Math.round((totalMemoryBytes / GIB_BYTES) * 10) / 10,
    diskUsedGb: mainDisk === undefined ? 0 : mainDisk.usedGb,
    diskTotalGb: mainDisk === undefined ? 0 : mainDisk.totalGb,
    cpuModel: os.cpus()[0]?.model ?? "unknown",
    cpuCores: os.cpus().length,
    platform: os.platform(),
    hostname: os.hostname(),
    uptimeHours: Math.round((os.uptime() / 3600) * 10) / 10,
    loadAverage: isWindowsPlatform() ? 0 : Math.round(os.loadavg()[0] * 100) / 100,
    processCount: 0,
    nodeVersion: process.version,
    diskInfo: disks,
    timestamp: new Date().toISOString(),
  };
}
