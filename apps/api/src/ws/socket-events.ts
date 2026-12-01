import type { Socket } from "socket.io";
import { createLogger } from "../lib/logger";
import { ensureSocketTraceId } from "./socket-trace";

export type SocketAcknowledge = (response: unknown) => void;

const logger = createLogger("ws");

export function logSocketHandlerError(client: Socket, event: string, error: unknown): void {
  logger.warn("socket handler error", {
    traceId: ensureSocketTraceId(client),
    event,
    message: error instanceof Error ? error.message : String(error),
  });
}

function runSocketHandler(client: Socket, event: string, handler: () => void): void {
  try {
    handler();
  } catch (error) {
    logSocketHandlerError(client, event, error);
  }
}

export function extractSocketAcknowledge(args: unknown[]): SocketAcknowledge | undefined {
  const lastArgument = args[args.length - 1];
  const isCallback = typeof lastArgument === "function";
  return isCallback ? (lastArgument as SocketAcknowledge) : undefined;
}

function extractSocketPayload(args: unknown[]): unknown {
  const firstArgument = args[0];
  const isCallback = typeof firstArgument === "function";
  return isCallback ? undefined : firstArgument;
}

export function onSocketEvent(
  client: Socket,
  event: string,
  handler: (payload: unknown, acknowledge: SocketAcknowledge | undefined) => void
): void {
  client.on(event, (...args: unknown[]) => {
    runSocketHandler(client, event, () => {
      handler(extractSocketPayload(args), extractSocketAcknowledge(args));
    });
  });
}

export function acknowledgeSocketEvent(acknowledge: SocketAcknowledge | undefined, response: unknown): void {
  if (acknowledge !== undefined) {
    acknowledge(response);
  }
}
