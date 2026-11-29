import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { APIError } from "better-auth";
import { auth, getSessionFromCookieHeader } from "../auth/adapter";
import type { AuthSessionResult } from "../auth/adapter";
import { db } from "../db";
import { authSession } from "../db/schema";
import { BusinessError } from "../lib/errors";

const DEV_FALLBACK_USER_ID = "cmfqn1ylt00003zqng31cyqtj";
const DEV_FALLBACK_USER_EMAIL = "e2e@freemonitor.dev";
const DEV_FALLBACK_USER_NAME = "E2E User";
const PRODUCTION_INVALID_TOKEN_MESSAGE = "Invalid or missing authentication token.";
const INVALID_CREDENTIALS_MESSAGE = "无效的邮箱或密码";
const SESSION_COOKIE_NAME = "better-auth.session_token";
const LEGACY_REFRESH_COOKIE_NAME = "refreshToken";

type AuthRouteContext = Context;

type AuthApiResponse = {
  headers: Headers;
  response: { token: string | null; user: { id: string; email: string; name: string; role: string } };
};

function isProductionEnvironment(): boolean {
  return process.env.NODE_ENV === "production";
}

function toUnauthorized(message: string): BusinessError {
  return new BusinessError("UNAUTHORIZED", message, 401);
}

function toAuthSuccessResponse(
  context: AuthRouteContext,
  data: unknown,
  statusCode = 200
): {
  success: boolean;
  statusCode: number;
  message: string;
  data: unknown;
  timestamp: string;
  path: string;
  requestId: string | undefined;
} {
  return {
    success: true,
    statusCode,
    message: "Success",
    data,
    timestamp: new Date().toISOString(),
    path: context.req.path,
    requestId: context.req.header("x-request-id"),
  };
}

async function readJsonBody(context: AuthRouteContext): Promise<unknown> {
  return context.req.json().catch(() => ({}));
}

function mapBetterAuthError(error: unknown, fallbackMessage: string): never {
  if (error instanceof APIError && (error.status === 401 || error.status === "UNAUTHORIZED")) {
    throw toUnauthorized(fallbackMessage);
  }
  throw error;
}

function buildDevFallbackProfileUser(): Record<string, unknown> {
  const now = new Date().toISOString();
  return {
    id: DEV_FALLBACK_USER_ID,
    email: DEV_FALLBACK_USER_EMAIL,
    name: DEV_FALLBACK_USER_NAME,
    role: "USER",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
}

async function requireAuthenticatedUser(context: AuthRouteContext): Promise<{
  session: AuthSessionResult | null;
  userId: string;
  profileUser: Record<string, unknown>;
}> {
  const session = await getSessionFromCookieHeader(context.req.header("cookie"));
  if (!session) {
    if (isProductionEnvironment()) {
      throw toUnauthorized(PRODUCTION_INVALID_TOKEN_MESSAGE);
    }
    return {
      session,
      userId: DEV_FALLBACK_USER_ID,
      profileUser: buildDevFallbackProfileUser(),
    };
  }
  return {
    session,
    userId: session.user.id,
    profileUser: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
    },
  };
}

function readCookieValue(cookieHeader: string, cookieName: string): string | undefined {
  for (const cookiePart of cookieHeader.split(";")) {
    const [name, ...valueParts] = cookiePart.trim().split("=");
    if (name === cookieName && valueParts.length > 0) {
      return valueParts.join("=");
    }
  }
  return undefined;
}

function applyAuthCookies(context: AuthRouteContext, headers: Headers): void {
  for (const cookieValue of headers.getSetCookie()) {
    context.header("Set-Cookie", cookieValue);
  }
}

function calculateRemainingSeconds(expiresAt: Date): number {
  return Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
}

async function readSessionExpiry(userId: string, token: string | null): Promise<Date> {
  const rows = token
    ? await db
        .select({ expiresAt: authSession.expiresAt })
        .from(authSession)
        .where(eq(authSession.token, token))
        .limit(1)
    : await db
        .select({ expiresAt: authSession.expiresAt })
        .from(authSession)
        .where(eq(authSession.userId, userId))
        .orderBy(authSession.createdAt)
        .limit(1);
  const expiry = rows[0]?.expiresAt;
  if (!expiry) {
    return new Date(Date.now() + 600000);
  }
  return expiry;
}

async function signInWithCookies(
  context: AuthRouteContext,
  email: string,
  password: string
): Promise<{ expiresAt: Date; user: { id: string; email: string; name: string; role: string } }> {
  const result = (await auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  })) as AuthApiResponse;
  applyAuthCookies(context, result.headers);
  const expiresAt = await readSessionExpiry(result.response.user.id, result.response.token);
  return { expiresAt, user: result.response.user };
}

function toSessionResponseRow(row: {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
  expiresAt: Date;
}, currentSessionId: string): Record<string, unknown> {
  return {
    id: row.id,
    userAgent: row.userAgent ?? "",
    ipAddress: row.ipAddress ?? "",
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    revoked: false,
    lastActivityAt: null,
    isCurrent: row.id === currentSessionId,
  };
}

export {
  applyAuthCookies,
  calculateRemainingSeconds,
  isProductionEnvironment,
  INVALID_CREDENTIALS_MESSAGE,
  LEGACY_REFRESH_COOKIE_NAME,
  mapBetterAuthError,
  readCookieValue,
  readJsonBody,
  readSessionExpiry,
  requireAuthenticatedUser,
  SESSION_COOKIE_NAME,
  signInWithCookies,
  toAuthSuccessResponse,
  toSessionResponseRow,
  type AuthRouteContext,
};
