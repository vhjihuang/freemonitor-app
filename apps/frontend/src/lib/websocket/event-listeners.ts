import type { Socket } from 'socket.io-client';
import { standardizeError } from '../error-handler';
import type { AlertNotification, DeviceMetricsUpdate } from './types';

export interface SocketEventHandlers {
  onConnect: () => void;
  onDisconnect: (reason: string) => void;
  onError: (error: unknown) => void;
  shouldReconnect: () => boolean;
  requestReconnect: () => void;
  onMetricsUpdate?: (data: DeviceMetricsUpdate) => void;
  onAlertNotification?: (data: AlertNotification) => void;
}

function registerConnectionEvents(socket: Socket, handlers: SocketEventHandlers): void {
  socket.on('connect', () => {
    console.log('WebSocket 连接成功');
    handlers.onConnect();
  });

  socket.on('disconnect', (reason) => {
    console.log('WebSocket 断开连接:', reason);
    handlers.onDisconnect(reason);
    handlers.onError(standardizeError(new Error(`WebSocket disconnected: ${reason}`)));

    if (handlers.shouldReconnect() && reason !== 'io server disconnect') {
      handlers.requestReconnect();
    }
  });

  socket.on('connect_error', (error) => {
    console.error('WebSocket 连接错误:', error);
    handlers.onError(standardizeError(error));

    if (handlers.shouldReconnect()) {
      handlers.requestReconnect();
    }
  });

  socket.on('error', (error) => {
    console.error('WebSocket 错误:', error);
    handlers.onError(standardizeError(error));
  });
}

function registerBusinessEvents(socket: Socket, handlers: SocketEventHandlers): void {
  socket.on('metrics:update', (data: DeviceMetricsUpdate) => {
    console.log('收到指标更新:', data);
    handlers.onMetricsUpdate?.(data);
  });

  socket.on('metrics:realtime', (data: DeviceMetricsUpdate) => {
    console.log('收到实时指标:', data);
    handlers.onMetricsUpdate?.(data);
  });

  socket.on('alert:notification', (data: AlertNotification) => {
    console.log('收到告警通知:', data);
    handlers.onAlertNotification?.(data);
  });

  socket.on('alert:realtime', (data: AlertNotification) => {
    console.log('收到实时告警:', data);
    handlers.onAlertNotification?.(data);
  });

  socket.on('subscription:success', (data) => {
    console.log('订阅成功:', data);
  });

  socket.on('subscription:error', (data) => {
    console.error('订阅失败:', data);
  });

  socket.on('unsubscription:success', (data) => {
    console.log('取消订阅成功:', data);
  });

  socket.on('unsubscription:error', (data) => {
    console.error('取消订阅失败:', data);
  });

  socket.on('pong', () => {
    console.log('WebSocket: 收到pong响应');
  });
}

export function registerSocketEventListeners(socket: Socket, handlers: SocketEventHandlers): void {
  registerConnectionEvents(socket, handlers);
  registerBusinessEvents(socket, handlers);
}
