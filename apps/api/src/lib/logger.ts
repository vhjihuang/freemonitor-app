import { AsyncLocalStorage } from "node:async_hooks";

export const requestTraceStorage = new AsyncLocalStorage<{ traceId: string }>();

export type AppLogger = {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
};

export function createLogger(scope: string): AppLogger {
  const writeLogEntry = (
    level: "info" | "warn" | "error",
    message: string,
    meta?: Record<string, unknown>,
  ): void => {
    const traceContext = requestTraceStorage.getStore();
    const entry: Record<string, unknown> = {
      level,
      time: new Date().toISOString(),
      scope,
      message,
      ...(traceContext ? { traceId: traceContext.traceId } : {}),
      ...meta,
    };
    process.stdout.write(`${JSON.stringify(entry)}\n`);
  };

  return {
    info: (message, meta) => writeLogEntry("info", message, meta),
    warn: (message, meta) => writeLogEntry("warn", message, meta),
    error: (message, meta) => writeLogEntry("error", message, meta),
  };
}
