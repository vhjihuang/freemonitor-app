import type { Socket } from 'socket.io-client';

const RESPONSE_TIMEOUT_MS = 5000;

interface StreamResponse {
  event?: string;
  data?: string;
  subscriberCount?: number;
}

function awaitStreamResponse(socket: Socket, event: string, payload: Record<string, string>): Promise<StreamResponse | null> {
  return new Promise((resolve) => {
    const responseHandler = (response: StreamResponse) => {
      clearTimeout(timer);
      socket.off(event, responseHandler);
      resolve(response);
    };

    const timer = setTimeout(() => {
      socket.off(event, responseHandler);
      resolve(null);
    }, RESPONSE_TIMEOUT_MS);

    socket.once(event, responseHandler);
    socket.emit(event, payload);
  });
}

export async function requestMetricsStart(socket: Socket | null, deviceId?: string): Promise<boolean> {
  if (!socket?.connected) {
    console.warn('WebSocket 未连接，无法启动指标推送');
    return false;
  }

  const response = await awaitStreamResponse(socket, 'metrics:start', deviceId ? { deviceId } : {});
  return response?.event === 'metrics:start';
}

export async function requestMetricsStop(socket: Socket | null, deviceId?: string): Promise<boolean> {
  if (!socket?.connected) {
    console.warn('WebSocket 未连接，无法停止指标推送');
    return false;
  }

  const response = await awaitStreamResponse(socket, 'metrics:stop', deviceId ? { deviceId } : {});
  return response?.event === 'metrics:stop';
}

export async function requestMetricsStatus(
  socket: Socket | null,
  deviceId?: string
): Promise<{ isStreaming: boolean; subscriberCount: number }> {
  if (!socket?.connected) {
    return { isStreaming: false, subscriberCount: 0 };
  }

  const response = await awaitStreamResponse(socket, 'metrics:status', deviceId ? { deviceId } : {});
  if (!response) {
    return { isStreaming: false, subscriberCount: 0 };
  }

  return {
    isStreaming: response.data === 'streaming',
    subscriberCount: response.subscriberCount ?? 0,
  };
}
