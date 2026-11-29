import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { createLogger } from "../lib/logger";
import {
  clearDeviceAccessCacheForUser,
  validateAlertAccess,
  validateDeviceAccess,
} from "./device-access";
import { createMetricsPublisher, type MetricsPublisher } from "./publisher";
import {
  acknowledgeSocketEvent,
  logSocketHandlerError,
  onSocketEvent,
  type SocketAcknowledge,
} from "./socket-events";
import type { DeviceMetricsBroadcast } from "./system-metrics";

const DEV_SOCKET_USER_ID = "dev-user-id";
const DEFAULT_METRICS_DEVICE_ID = "local-dev-machine";
const ACTIVITY_CLEANUP_INTERVAL_MS = 60000;
const ACTIVITY_TIMEOUT_MS = 1800000;
const METRICS_PROCESS_DELAY_MS = 10;
const ALERT_PROCESS_DELAY_MS = 10;
const PING_TIMEOUT_MS = 20000;
const PING_INTERVAL_MS = 25000;

type SocketUser = {
  id: string;
  email?: string;
  name?: string;
  role?: string;
};

type ConnectedClientEntry = {
  connectedAt: number;
  lastActivity: number;
};

type DeviceMetricsEventData = {
  deviceId?: string;
  cpu?: number;
  memory?: number;
  disk?: number;
  networkIn?: number;
  networkOut?: number;
};

type AlertTriggerEventData = {
  alertId?: string;
  deviceId?: string;
};

const logger = createLogger("ws");
const connectedClients = new Map<string, ConnectedClientEntry>();
const metricsSubscribers = new Map<string, Set<string>>();
let metricsPublisher: MetricsPublisher | null = null;
let activityCleanupTimer: NodeJS.Timeout | null = null;
let socketServer: Server | null = null;

function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}

function resolveMetricsDeviceId(): string {
  return process.env.METRICS_DEVICE_ID || DEFAULT_METRICS_DEVICE_ID;
}

function buildDeviceRoomName(deviceId: string): string {
  return `device:${deviceId}`;
}

function buildUserRoomName(userId: string): string {
  return `user:${userId}`;
}

function toCurrentTimestamp(): number {
  return Date.now();
}

function resolveSocketUser(client: Socket): SocketUser | null {
  return (client.data.user as SocketUser | undefined) ?? null;
}

function isAuthenticatedDevelopmentEnvironment(): boolean {
  return process.env.NODE_ENV !== "production";
}

async function authenticateSocket(client: Socket, next: (error?: Error) => void): Promise<void> {
  if (isAuthenticatedDevelopmentEnvironment()) {
    client.data.user = { id: DEV_SOCKET_USER_ID };
    client.data.deviceId = resolveMetricsDeviceId();
    next();
    return;
  }
  logger.warn("unauthenticated socket connection rejected", { socketId: client.id });
  next(new Error("Authentication required"));
}

function handleNewConnection(client: Socket): void {
  connectedClients.set(client.id, {
    connectedAt: toCurrentTimestamp(),
    lastActivity: toCurrentTimestamp(),
  });
  const socketUser = resolveSocketUser(client);
  const deviceId = client.data.deviceId as string;
  if (socketUser === null) {
    logger.warn("socket connection without authenticated user", { socketId: client.id });
    client.disconnect(true);
    return;
  }
  client.join(buildUserRoomName(socketUser.id));
  if (deviceId) {
    client.join(buildDeviceRoomName(deviceId));
  }
  client.emit("connection:established", {
    clientId: client.id,
    timestamp: new Date().toISOString(),
  });
  logger.info("socket connected", { socketId: client.id, userId: socketUser.id, deviceId });
}

function handleClientDisconnect(client: Socket): void {
  connectedClients.delete(client.id);
  removeMetricsSubscriber(client.id);
  const socketUser = resolveSocketUser(client);
  if (socketUser !== null) {
    clearDeviceAccessCacheForUser(socketUser.id);
  }
  logger.info("socket disconnected", { socketId: client.id });
}

function removeMetricsSubscriber(socketId: string): void {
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

function hasActiveMetricsSubscribers(): boolean {
  return metricsSubscribers.size > 0;
}

function cleanupInactiveClients(): void {
  const now = Date.now();
  for (const [socketId, clientEntry] of connectedClients) {
    const isInactiveForTooLong = now - clientEntry.lastActivity > ACTIVITY_TIMEOUT_MS;
    if (!isInactiveForTooLong) {
      continue;
    }
    connectedClients.delete(socketId);
    removeMetricsSubscriber(socketId);
    const client = socketServer?.sockets?.sockets.get(socketId);
    if (client !== undefined) {
      client.disconnect(true);
    }
  }
}

function updateClientActivity(client: Socket): void {
  const clientEntry = connectedClients.get(client.id);
  if (clientEntry !== undefined) {
    clientEntry.lastActivity = toCurrentTimestamp();
  }
}

async function handleDeviceMetricsEvent(client: Socket, data: DeviceMetricsEventData): Promise<void> {
  updateClientActivity(client);
  const socketUser = resolveSocketUser(client);
  const hasDeviceAccess = await validateDeviceAccess(
    socketUser?.id ?? DEV_SOCKET_USER_ID,
    data.deviceId ?? ""
  );
  if (!hasDeviceAccess) {
    throw new Error("无权限访问该设备");
  }
  await sleep(METRICS_PROCESS_DELAY_MS);
  broadcastDeviceMetrics({
    deviceId: data.deviceId ?? resolveMetricsDeviceId(),
    cpu: data.cpu ?? 0,
    memory: data.memory ?? 0,
    disk: data.disk ?? 0,
    networkIn: data.networkIn,
    networkOut: data.networkOut,
    timestamp: new Date().toISOString(),
  });
}

async function handleAlertTriggerEvent(client: Socket, data: AlertTriggerEventData): Promise<unknown> {
  updateClientActivity(client);
  const socketUser = resolveSocketUser(client);
  const hasAlertAccess = await validateAlertAccess(
    socketUser?.id ?? DEV_SOCKET_USER_ID,
    data.alertId ?? ""
  );
  if (!hasAlertAccess) {
    throw new Error("无权限触发该告警");
  }
  await sleep(ALERT_PROCESS_DELAY_MS);
  socketServer?.emit("alert:notification", data);
  return { event: "alert:trigger", data: "success" };
}

function extractDeviceIdList(data: unknown): string[] {
  const rawDeviceIds = Array.isArray((data as { deviceIds?: unknown })?.deviceIds)
    ? (data as { deviceIds: unknown[] }).deviceIds
    : [(data as { deviceIds?: unknown })?.deviceIds];
  return rawDeviceIds.filter((deviceId): deviceId is string => typeof deviceId === "string");
}

function handleDeviceSubscribe(client: Socket, data: unknown): {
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

function handleDeviceUnsubscribe(client: Socket, data: unknown): {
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

function handleMetricsStart(client: Socket, data: unknown): {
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

function handleMetricsStop(client: Socket, data: unknown): {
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

function handleMetricsStatus(client: Socket, data: unknown): {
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

function handlePing(client: Socket, acknowledge: SocketAcknowledge | undefined): void {
  const pingResponse = {
    event: "pong",
    data: "pong",
    timestamp: new Date().toISOString(),
  };
  if (acknowledge !== undefined) {
    acknowledge(pingResponse);
  }
  client.emit("pong");
}

function registerDeviceEvents(client: Socket): void {
  onSocketEvent(client, "device:metrics", (payload) => {
    const data = payload as DeviceMetricsEventData;
    handleDeviceMetricsEvent(client, data).catch((error) => logSocketHandlerError("device:metrics", error));
  });
  onSocketEvent(client, "alert:trigger", (payload, acknowledge) => {
    const data = payload as AlertTriggerEventData;
    handleAlertTriggerEvent(client, data)
      .then((response) => acknowledgeSocketEvent(acknowledge, response))
      .catch((error) => logSocketHandlerError("alert:trigger", error));
  });
  onSocketEvent(client, "device:subscribe", (payload, acknowledge) => {
    acknowledgeSocketEvent(acknowledge, handleDeviceSubscribe(client, payload));
  });
  onSocketEvent(client, "device:unsubscribe", (payload, acknowledge) => {
    acknowledgeSocketEvent(acknowledge, handleDeviceUnsubscribe(client, payload));
  });
}

function registerMetricsEvents(client: Socket): void {
  onSocketEvent(client, "metrics:start", (payload, acknowledge) => {
    acknowledgeSocketEvent(acknowledge, handleMetricsStart(client, payload));
  });
  onSocketEvent(client, "metrics:stop", (payload, acknowledge) => {
    acknowledgeSocketEvent(acknowledge, handleMetricsStop(client, payload));
  });
  onSocketEvent(client, "metrics:status", (payload, acknowledge) => {
    acknowledgeSocketEvent(acknowledge, handleMetricsStatus(client, payload));
  });
  onSocketEvent(client, "ping", (payload, acknowledge) => {
    handlePing(client, acknowledge);
  });
}

function registerConnectionEvents(client: Socket): void {
  registerDeviceEvents(client);
  registerMetricsEvents(client);
  client.on("disconnect", () => {
    handleClientDisconnect(client);
  });
}

export function broadcastDeviceMetrics(metrics: DeviceMetricsBroadcast): void {
  socketServer?.to(buildDeviceRoomName(metrics.deviceId)).emit("metrics:realtime", metrics);
}

export function initializeWebSocketGateway(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"], credentials: false },
    transports: ["websocket", "polling"],
    pingTimeout: PING_TIMEOUT_MS,
    pingInterval: PING_INTERVAL_MS,
  });
  socketServer = io;
  metricsPublisher = createMetricsPublisher(
    { broadcastDeviceMetrics },
    hasActiveMetricsSubscribers,
    (message) => logger.info(message)
  );
  io.use(authenticateSocket);
  io.on("connection", (client: Socket) => {
    handleNewConnection(client);
    registerConnectionEvents(client);
  });
  activityCleanupTimer = setInterval(cleanupInactiveClients, ACTIVITY_CLEANUP_INTERVAL_MS);
  activityCleanupTimer.unref();
  logger.info("websocket gateway initialized", {});
  return io;
}
