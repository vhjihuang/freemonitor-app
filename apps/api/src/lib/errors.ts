import { ZodError } from "zod";

export class BusinessError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status?: number) {
    super(message);
    this.code = code;
    this.status = status ?? 400;
  }
}

export function toErrorResponse(
  error: unknown,
  traceId: string,
): { success: false; error: { code: string; message: string; traceId: string } } {
  if (error instanceof BusinessError) {
    return {
      success: false,
      error: { code: error.code, message: error.message, traceId },
    };
  }

  if (error instanceof ZodError) {
    return {
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: error.issues[0]?.message ?? "Invalid request",
        traceId,
      },
    };
  }

  return {
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Internal Server Error", traceId },
  };
}
