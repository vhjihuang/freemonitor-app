import * as React from 'react';
import { io, Socket } from 'socket.io-client';
import { isAuthenticated } from './auth';
import { registerSocketEventListeners } from './websocket/event-listeners';
import { createHealthCheckTimer, runHealthCheck } from './websocket/health-check';
import { requestMetricsStart, requestMetricsStatus, requestMetricsStop } from './websocket/metrics-stream';
import { COOKIE_AUTH_TOKEN, getValidCookieAuthToken } from './websocket/session';
import type { AlertNotification, ConnectionStats, DeviceMetricsUpdate, WebSocketConfig } from './websocket/types';

export type { AlertNotification, ConnectionStats, DeviceMetricsUpdate, WebSocketConfig } from './websocket/types';

const MAX_RECONNECT_ATTEMPTS = 5;
const BASE_RECONNECT_INTERVAL_MS = 1000;
const MAX_RECONNECT_INTERVAL_MS = 30000;
const SOCKET_TIMEOUT_MS = 30000;

export class WebSocketClient {
  private socket: Socket | null = null;
  private config: WebSocketConfig;
  private reconnectAttempts = 0;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private healthCheckInterval: ReturnType<typeof setInterval> | null = null;
  private isManualDisconnect = false;
  private isReconnecting = false;

  constructor(config: WebSocketConfig) {
    this.config = config;
  }

  connect(): void {
    console.log('WebSocket: 尝试建立连接', {
      hasSocket: !!this.socket,
      isConnected: this.socket?.connected,
      token: this.config.token ? 'cookie-auth' : 'null'
    });

    if (this.socket?.connected) {
      console.warn('WebSocket 已经连接');
      return;
    }

    this.isManualDisconnect = false;
    this.isReconnecting = false;
    this.reconnectAttempts = 0;
    this.clearReconnectTimeout();

    console.log('WebSocket: 使用Cookie认证机制建立连接');

    const queryParams: Record<string, string> = {
      auth: COOKIE_AUTH_TOKEN,
    };

    if (this.config.deviceId) {
      queryParams.deviceId = this.config.deviceId;
    }

    this.socket = io(process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3002', {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      query: queryParams,
      reconnection: false,
      timeout: SOCKET_TIMEOUT_MS,
      withCredentials: true,
    });

    this.setupEventListeners();
    this.startHealthCheck();
  }

  private setupEventListeners(): void {
    if (!this.socket) return;

    registerSocketEventListeners(this.socket, {
      onConnect: () => {
        this.reconnectAttempts = 0;
        this.isReconnecting = false;
        this.clearReconnectTimeout();
        this.config.onConnect?.();
      },
      onDisconnect: (reason) => {
        this.config.onDisconnect?.(reason);
      },
      onError: (error) => {
        this.config.onError?.(error);
      },
      shouldReconnect: () => !this.isManualDisconnect,
      requestReconnect: () => {
        void this.handleReconnect();
      },
      onMetricsUpdate: (data) => {
        this.config.onMetricsUpdate?.(data);
      },
      onAlertNotification: (data) => {
        this.config.onAlertNotification?.(data);
      },
    });
  }

  private async handleReconnect(): Promise<void> {
    if (this.isReconnecting || this.isManualDisconnect) {
      return;
    }

    if (!isAuthenticated()) {
      console.error('用户未认证，停止重连');
      return;
    }

    const token = await getValidCookieAuthToken();
    if (!token) {
      console.error('无法获取有效的访问令牌，停止重连');
      return;
    }

    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      console.error('达到最大重连次数，停止重连');
      return;
    }

    this.isReconnecting = true;
    this.reconnectAttempts++;

    const reconnectInterval = Math.min(
      BASE_RECONNECT_INTERVAL_MS * Math.pow(2, this.reconnectAttempts - 1),
      MAX_RECONNECT_INTERVAL_MS
    );

    console.log(`尝试重新连接 (${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})，等待 ${reconnectInterval}ms`);

    this.reconnectTimeout = setTimeout(() => {
      this.isReconnecting = false;
      if (this.socket && !this.isManualDisconnect) {
        this.config.token = token;
        this.socket.connect();
      }
    }, reconnectInterval);
  }

  private clearReconnectTimeout(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  private clearAllTimers(): void {
    this.clearReconnectTimeout();
    this.stopHealthCheck();
  }

  private startHealthCheck(): void {
    this.stopHealthCheck();
    this.healthCheckInterval = createHealthCheckTimer(() => {
      void this.performHealthCheck();
    });
  }

  private stopHealthCheck(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }

  private performHealthCheck(): Promise<void> {
    return runHealthCheck(
      this.socket,
      () => this.disconnect(),
      () => {
        void this.handleReconnect();
      }
    );
  }

  subscribeToDevices(deviceIds: string[]): void {
    this.socket?.emit('device:subscribe', { deviceIds });
  }

  unsubscribeFromDevices(deviceIds: string[]): void {
    this.socket?.emit('device:unsubscribe', { deviceIds });
  }

  sendDeviceMetrics(data: DeviceMetricsUpdate): void {
    this.socket?.emit('device:metrics', data);
  }

  sendAlertTrigger(data: AlertNotification): void {
    this.socket?.emit('alert:trigger', data);
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  disconnect(): void {
    console.log('WebSocket: 断开连接', {
      isManualDisconnect: this.isManualDisconnect,
      hasSocket: !!this.socket,
      isConnected: this.socket?.connected
    });

    this.isManualDisconnect = true;
    this.clearAllTimers();

    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }

    this.reconnectAttempts = 0;
    this.isReconnecting = false;
  }

  startMetrics(deviceId?: string): Promise<boolean> {
    return requestMetricsStart(this.socket, deviceId);
  }

  stopMetrics(deviceId?: string): Promise<boolean> {
    return requestMetricsStop(this.socket, deviceId);
  }

  getMetricsStatus(deviceId?: string): Promise<{ isStreaming: boolean; subscriberCount: number }> {
    return requestMetricsStatus(this.socket, deviceId);
  }

  updateToken(token: string): void {
    if (this.config) {
      this.config.token = token;
    }
  }

  getConnectionStats(): ConnectionStats {
    return {
      connected: this.isConnected(),
      id: this.socket?.id,
    };
  }
}

// React Hook 封装
export const useWebSocket = (config: WebSocketConfig) => {
  const [client] = React.useState(() => new WebSocketClient(config));

  React.useEffect(() => {
    return () => {
      client.disconnect();
    };
  }, [client]);

  return {
    connect: () => client.connect(),
    disconnect: () => client.disconnect(),
    subscribeToDevices: (deviceIds: string[]) => client.subscribeToDevices(deviceIds),
    unsubscribeFromDevices: (deviceIds: string[]) => client.unsubscribeFromDevices(deviceIds),
    sendDeviceMetrics: (data: DeviceMetricsUpdate) => client.sendDeviceMetrics(data),
    sendAlertTrigger: (data: AlertNotification) => client.sendAlertTrigger(data),
    isConnected: () => client.isConnected(),
    getConnectionStats: () => client.getConnectionStats(),
    startMetrics: (deviceId?: string) => client.startMetrics(deviceId),
    stopMetrics: (deviceId?: string) => client.stopMetrics(deviceId),
    getMetricsStatus: (deviceId?: string) => client.getMetricsStatus(deviceId),
  };
};

// 默认导出实例
export default WebSocketClient;
