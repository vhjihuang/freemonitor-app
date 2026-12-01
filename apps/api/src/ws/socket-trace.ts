import { randomUUID } from "node:crypto";
import type { Socket } from "socket.io";

const TRACE_ID_HEADER = "x-request-id";

export function ensureSocketTraceId(client: Socket): string {
  const existing = client.data.traceId as string | undefined;
  if (existing !== undefined) {
    return existing;
  }
  const headerValue = client.handshake.headers[TRACE_ID_HEADER];
  const traceId = typeof headerValue === "string" && headerValue.length > 0 ? headerValue : randomUUID();
  client.data.traceId = traceId;
  return traceId;
}
