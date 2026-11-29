import type { Socket } from "socket.io";
import type { MetricsPublisher } from "./publisher";
import type { SocketAcknowledge } from "./socket-events";

const DEFAULT_METRICS_DEVICE_ID = "local-dev-machine";

type MetricsSubscribers = Map<string, Set<string>>;

const metricsSubscribers: MetricsSubscribers = new Map();
let metricsPublisher: MetricsPublisher | null = null;

export function resolveMetricsDeviceId(): string {
  return process.env.METRICS_DEVICE_ID || DEFAULT_METRICS_DEVICE_ID;
}

export function buildDeviceRoomName(deviceId: string): string {
  return `device:${deviceId}`;
}

export function setMetricsPublisher(publisher: MetricsPublisher | null): void {
  metricsPublisher = publisher;
}

export function hasActiveMetricsSubscribers(): boolean {
  return metricsSubscribers.size > 0;
}

export function removeMetricsSubscriber(socketId: string): void {
  for (const [deviceId, deviceSubscribers] of metricsSubscribers) {
    if (!deviceSubscribers.delete(socketId)) {
      continue;
    }
    if (deviceSubscribers.size === 0) {
      metricsSubscribers.delete(deviceId);
      metricsPublisher?.stopPublishing();
    }
  }
}

export function extractDeviceIdList(data: unknown): string[] {
  const rawDeviceIds = Array.isArray((data as { deviceIds?: unknown })?.deviceIds)
    ? (data as { deviceIds: unknown[] }).deviceIds
    : [(data as { deviceIds?: unknown })?.deviceIds];
  return rawDeviceIds.filter((deviceId): deviceId is string => typeof deviceId === "string");
}

export function handleDeviceSubscribe(client: Socket, data: unknown): {
  event: string;
  data: string;
  subscribedDevices: string[];
} {
  const rawDeviceIds = extractDeviceIdList(data);
  const deviceIds = rawDeviceIds.filter((deviceId) => deviceId.trim() !== "");
  const targetDeviceIds = deviceIds.length > 0 ? deviceIds : [resolveMetricsDeviceId()];
  for (const deviceId of targetDeviceIds) {
    client.join(buildDeviceRoomName(deviceId));
  }
  return {
    event: "device:subscribe",
    data: "success",
    subscribedDevices: targetDeviceIds,
  };
}

export function handleDeviceUnsubscribe(client: Socket, data: unknown): {
  event: string;
  data: string;
  unsubscribedDevices: string[];
} {
  const deviceIds = extractDeviceIdList(data);
  for (const deviceId of deviceIds) {
    client.leave(buildDeviceRoomName(deviceId));
  }
  return {
    event: "device:unsubscribe",
    data: "success",
    unsubscribedDevices: deviceIds,
  };
}

function resolveMetricsDeviceIdFromPayload(data: unknown): string {
  const payloadDeviceId = (data as { deviceId?: unknown } | undefined)?.deviceId;
  const hasValidDeviceId = typeof payloadDeviceId === "string" && payloadDeviceId.trim() !== "";
  return hasValidDeviceId ? payloadDeviceId : resolveMetricsDeviceId();
}

export function handleMetricsStart(client: Socket, data: unknown): {
  event: string;
  data: string;
  deviceId: string;
  message: string;
} {
  const deviceId = resolveMetricsDeviceIdFromPayload(data);
  const deviceSubscribers = metricsSubscribers.get(deviceId) ?? new Set<string>();
  deviceSubscribers.add(client.id);
  metricsSubscribers.set(deviceId, deviceSubscribers);
  client.join(buildDeviceRoomName(deviceId));
  metricsPublisher?.startPublishing();
  const response = {
    event: "metrics:start",
    data: "success",
    deviceId,
    message: "Metrics streaming started",
  };
  client.emit("metrics:start", response);
  return response;
}

export function handleMetricsStop(client: Socket, data: unknown): {
  event: string;
  data: string;
  deviceId: string;
  message: string;
} {
  const deviceId = resolveMetricsDeviceIdFromPayload(data);
  const deviceSubscribers = metricsSubscribers.get(deviceId);
  if (deviceSubscribers !== undefined) {
    deviceSubscribers.delete(client.id);
    if (deviceSubscribers.size === 0) {
      metricsSubscribers.delete(deviceId);
      metricsPublisher?.stopPublishing();
    }
  }
  client.leave(buildDeviceRoomName(deviceId));
  const response = {
    event: "metrics:stop",
    data: "success",
    deviceId,
    message: "Metrics streaming stopped",
  };
  client.emit("metrics:stop", response);
  return response;
}

export function handleMetricsStatus(client: Socket, data: unknown): {
  event: string;
  data: string;
  deviceId: string;
  subscriberCount: number;
} {
  const deviceId = resolveMetricsDeviceIdFromPayload(data);
  const deviceSubscribers = metricsSubscribers.get(deviceId);
  const isStreaming = deviceSubscribers !== undefined && deviceSubscribers.size > 0;
  return {
    event: "metrics:status",
    data: isStreaming ? "streaming" : "stopped",
    deviceId,
    subscriberCount: deviceSubscribers?.size ?? 0,
  };
}
