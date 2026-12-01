import type { Socket } from 'socket.io-client';
import { getValidCookieAuthToken } from './session';

const HEALTH_CHECK_INTERVAL_MS = 30000;
const PING_TIMEOUT_MS = 10000;

export function createHealthCheckTimer(runCheck: () => void): ReturnType<typeof setInterval> {
  return setInterval(runCheck, HEALTH_CHECK_INTERVAL_MS);
}

function sendPing(socket: Socket): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    socket.timeout(PING_TIMEOUT_MS).emit('ping', (err: Error | null) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

async function handlePingFailure(socket: Socket, message: string, disconnect: () => void, reconnect: () => void): Promise<void> {
  console.warn('WebSocket: 心跳检测失败', message);

  if (message.includes('timeout') || message.includes('Timeout')) {
    console.log('WebSocket: 心跳检测超时，检查连接状态后决定是否重连');
    if (!socket.connected) {
      console.log('WebSocket: 连接已断开，触发重连');
      reconnect();
    } else {
      console.log('WebSocket: 连接仍然活跃，可能是临时网络问题，不触发重连');
    }
    return;
  }

  if (message.includes('unauthorized') || message.includes('Unauthorized')) {
    console.log('WebSocket: 认证失败，需要重新认证');
    disconnect();
    return;
  }

  console.log('WebSocket: 心跳检测其他错误，不触发重连');
}

export async function runHealthCheck(
  socket: Socket | null,
  disconnect: () => void,
  reconnect: () => void
): Promise<void> {
  if (!socket?.connected) {
    console.log('WebSocket: 连接未建立，跳过健康检查');
    return;
  }

  console.log('WebSocket: 执行健康检查');

  const token = await getValidCookieAuthToken();
  if (!token) {
    console.warn('WebSocket: 用户信息无效，断开连接');
    disconnect();
    return;
  }

  try {
    console.log('WebSocket: 发送ping心跳包');
    await sendPing(socket);
    console.log('WebSocket: 心跳检测成功');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await handlePingFailure(socket, message, disconnect, reconnect);
  }
}
