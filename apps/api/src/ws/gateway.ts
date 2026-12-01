import type { Server as HttpServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Server, type Socket } from "socket.io";
import { getSessionFromCookieHeader } from "../auth/adapter";
import { createLogger } from "../lib/logger";
import {
  clearDeviceAccessCacheForUser,
  validateAlertAccess,
  validateDeviceAccess,
} from "./device-access";
import {
  buildDeviceRoomName,
  handleDeviceSubscribe,
  handleDeviceUnsubscribe,
  handleMetricsStart,
  handleMetricsStatus,
  handleMetricsStop,
  hasActiveMetricsSubscribers,
  removeMetricsSubscriber,
  resolveMetricsDeviceId,
  setMetricsPublisher,
} from "./metrics-events";
import { createMetricsPublisher, type MetricsPublisher } from "./publisher";
import {
  acknowledgeSocketEvent,
  logSocketHandlerError,
  onSocketEvent,
  type SocketAcknowledge,
} from "./socket-events";
import { ensureSocketTraceId } from "./socket-trace";
import type { DeviceMetricsBroadcast } from "./system-metrics";

const DEV_SOCKET_USER_ID = "dev-user-id";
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
let activityCleanupTimer: NodeJS.Timeout | null = null;
let socketServer: Server | null = null;

function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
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
  const traceId = ensureSocketTraceId(client);
  const session = await getSessionFromCookieHeader(client.handshake.headers.cookie);
  if (session) {
    client.data.user = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
    };
    client.data.deviceId = resolveMetricsDeviceId();
    next();
    return;
  }
  if (isAuthenticatedDevelopmentEnvironment()) {
    client.data.user = { id: DEV_SOCKET_USER_ID };
    client.data.deviceId = resolveMetricsDeviceId();
    next();
    return;
  }
  logger.warn("unauthenticated socket connection rejected", { traceId, socketId: client.id });
  next(new Error("Authentication required"));
}

function handleNewConnection(client: Socket): void {
  connectedClients.set(client.id, {
    connectedAt: toCurrentTimestamp(),
    lastActivity: toCurrentTimestamp(),
  });
  const socketUser = resolveSocketUser(client);
  const deviceId = client.data.deviceId as string;
  const traceId = ensureSocketTraceId(client);
  if (socketUser === null) {
    logger.warn("socket connection without authenticated user", { traceId, socketId: client.id });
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
  logger.info("socket connected", { traceId, socketId: client.id, userId: socketUser.id, deviceId });
}

function handleClientDisconnect(client: Socket): void {
  connectedClients.delete(client.id);
  removeMetricsSubscriber(client.id);
  const socketUser = resolveSocketUser(client);
  if (socketUser !== null) {
    clearDeviceAccessCacheForUser(socketUser.id);
  }
  logger.info("socket disconnected", { traceId: ensureSocketTraceId(client), socketId: client.id });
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
    handleDeviceMetricsEvent(client, data).catch((error) => logSocketHandlerError(client, "device:metrics", error));
  });
  onSocketEvent(client, "alert:trigger", (payload, acknowledge) => {
    const data = payload as AlertTriggerEventData;
    handleAlertTriggerEvent(client, data)
      .then((response) => acknowledgeSocketEvent(acknowledge, response))
      .catch((error) => logSocketHandlerError(client, "alert:trigger", error));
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
  const gatewayTraceId = randomUUID();
  const metricsPublisher: MetricsPublisher = createMetricsPublisher(
    { broadcastDeviceMetrics },
    hasActiveMetricsSubscribers,
    (message) => logger.info(message, { traceId: gatewayTraceId })
  );
  setMetricsPublisher(metricsPublisher);
  io.use(authenticateSocket);
  io.on("connection", (client: Socket) => {
    handleNewConnection(client);
    registerConnectionEvents(client);
  });
  activityCleanupTimer = setInterval(cleanupInactiveClients, ACTIVITY_CLEANUP_INTERVAL_MS);
  activityCleanupTimer.unref();
  logger.info("websocket gateway initialized", { traceId: gatewayTraceId });
  return io;
}
