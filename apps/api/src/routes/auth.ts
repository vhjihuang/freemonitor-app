import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { Hono } from "hono";
import type { Next } from "hono";
import { auth, getSessionFromCookieHeader, hashPasswordWithScrypt } from "../auth/adapter";
import { db } from "../db";
import { authAccount, authSession, authUser, users } from "../db/schema";
import { BusinessError } from "../lib/errors";
import { createLogger } from "../lib/logger";
import {
  parseForgotPasswordBody,
  parseLoginBody,
  parseRegisterBody,
  parseResetPasswordBody,
} from "../lib/schemas/auth";
import {
  applyAuthCookies,
  calculateRemainingSeconds,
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
} from "../services/auth";

const EMAIL_CONFLICT_MESSAGE = "邮箱已被注册";
const MISSING_REFRESH_TOKEN_MESSAGE = "缺少刷新令牌";
const INVALID_REFRESH_TOKEN_MESSAGE = "刷新令牌无效";
const SESSION_NOT_FOUND_MESSAGE = "会话不存在或不属于当前用户";
const INVALID_RESET_TOKEN_MESSAGE = "无效或已过期的重置令牌";
const FORBIDDEN_MESSAGE = "Forbidden resource";
const PASSWORD_RESET_TOKEN_TTL_MS = 3600000;
const FORGOT_PASSWORD_TOKEN_BYTES = 16;

const authLogger = createLogger("auth");

function resolveClientIpAddress(context: AuthRouteContext): string {
  const forwardedFor = context.req.header("x-forwarded-for");
  if (!forwardedFor) {
    return "127.0.0.1";
  }
  return forwardedFor.split(",")[0].trim() || "127.0.0.1";
}

const rateLimitBuckets = new Map<string, { windowStart: number; count: number }>();

function consumeRateLimit(routeName: string, limit: number, windowMs: number, ip: string): void {
  const bucketKey = `${routeName}:${ip}`;
  const now = Date.now();
  const bucket = rateLimitBuckets.get(bucketKey);
  if (!bucket || now - bucket.windowStart >= windowMs) {
    rateLimitBuckets.set(bucketKey, { windowStart: now, count: 1 });
    return;
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    throw new BusinessError("THROTTLED", "Too Many Requests", 429);
  }
}

function createRateLimitMiddleware(routeName: string, limit: number, windowMs: number) {
  return async (context: AuthRouteContext, next: Next) => {
    consumeRateLimit(routeName, limit, windowMs, resolveClientIpAddress(context));
    await next();
  };
}

function requireValidSessionToken(token: string) {
  return getSessionFromCookieHeader(`${SESSION_COOKIE_NAME}=${token}`);
}

async function findConflictingEmail(email: string): Promise<boolean> {  const [legacyUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, email), isNull(users.deletedAt)))
    .limit(1);
  if (legacyUser) {
    return true;
  }
  const [authUserRow] = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.email, email))
    .limit(1);
  return authUserRow !== undefined;
}

export const authRoutes = new Hono()
  .post("/auth/login", createRateLimitMiddleware("login", 5, 60000), async (context) => {
    const body = parseLoginBody(await readJsonBody(context));
    try {
      const signInResult = await signInWithCookies(context, body.email, body.password);
      await db
        .update(users)
        .set({ lastLoginAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, signInResult.user.id));
      return context.json(toAuthSuccessResponse(context, {
        user: signInResult.user,
        expiresIn: calculateRemainingSeconds(signInResult.expiresAt),
      }));
    } catch (error) {
      mapBetterAuthError(error, INVALID_CREDENTIALS_MESSAGE);
    }
  })
  .post("/auth/register", createRateLimitMiddleware("register", 3, 3600000), async (context) => {
    const body = parseRegisterBody(await readJsonBody(context));
    const hasConflict = await findConflictingEmail(body.email);
    if (hasConflict) {
      throw new BusinessError("CONFLICT", EMAIL_CONFLICT_MESSAGE, 409);
    }
    const result = await auth.api.signUpEmail({
      body: { email: body.email, password: body.password, name: body.name },
      returnHeaders: true,
    });
    applyAuthCookies(context, result.headers);
    const [accountRow] = await db
      .select({ password: authAccount.password })
      .from(authAccount)
      .where(eq(authAccount.userId, result.response.user.id))
      .limit(1);
    await db.insert(users).values({
      id: result.response.user.id,
      email: body.email,
      password: accountRow?.password ?? hashPasswordWithScrypt(body.password),
      name: body.name,
      role: "USER",
      isActive: true,
      lastLoginAt: new Date(),
      updatedAt: new Date(),
    });
    const expiresAt = await readSessionExpiry(
      result.response.user.id,
      result.response.token
    );
    return context.json(toAuthSuccessResponse(context, {
      user: result.response.user,
      expiresIn: calculateRemainingSeconds(expiresAt),
    }));
  })
  .post("/auth/refresh", createRateLimitMiddleware("refresh", 10, 60000), async (context) => {
    const cookies = context.req.header("cookie") ?? "";
    const cookieToken = readCookieValue(cookies, LEGACY_REFRESH_COOKIE_NAME)
      ?? readCookieValue(cookies, SESSION_COOKIE_NAME);
    if (!cookieToken) {
      throw new BusinessError("VALIDATION_FAILED", MISSING_REFRESH_TOKEN_MESSAGE, 422);
    }
    const session = await requireValidSessionToken(cookieToken);
    if (!session) {
      throw new BusinessError("UNAUTHORIZED", INVALID_REFRESH_TOKEN_MESSAGE, 401);
    }
    return context.json(toAuthSuccessResponse(context, {
      user: session.user,
      expiresIn: calculateRemainingSeconds(session.session.expiresAt),
    }));
  })
  .post("/auth/logout", createRateLimitMiddleware("logout", 100, 60000), async (context) => {
    try {
      const result = await auth.api.signOut({
        headers: new Headers(context.req.raw.headers),
        returnHeaders: true,
      });
      applyAuthCookies(context, result.headers);
    } catch (error) {
      authLogger.warn("sign-out failed during logout", { error: String(error) });
    }
    return context.json({ success: true }, 201);
  })
  .get("/auth/profile", async (context) => {
    const { profileUser } = await requireAuthenticatedUser(context);
    return context.json(toAuthSuccessResponse(context, profileUser));
  })
  .get("/auth/sessions", async (context) => {
    const { session, userId } = await requireAuthenticatedUser(context);
    if (!session) {
      return context.json(toAuthSuccessResponse(context, []));
    }
    const sessionRows = await db
      .select({
        id: authSession.id,
        userAgent: authSession.userAgent,
        ipAddress: authSession.ipAddress,
        createdAt: authSession.createdAt,
        expiresAt: authSession.expiresAt,
      })
      .from(authSession)
      .where(eq(authSession.userId, userId));
    const data = sessionRows
      .sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime())
      .map((row) => toSessionResponseRow(row, session.session.id));
    return context.json(toAuthSuccessResponse(context, data));
  })
  .delete("/auth/sessions/:id", async (context) => {
    const { userId } = await requireAuthenticatedUser(context);
    const sessionId = context.req.param("id");
    const deletedRows = await db
      .delete(authSession)
      .where(and(eq(authSession.id, sessionId), eq(authSession.userId, userId)))
      .returning({ id: authSession.id });
    if (deletedRows.length === 0) {
      throw new BusinessError("BAD_REQUEST", SESSION_NOT_FOUND_MESSAGE, 400);
    }
    return context.json(toAuthSuccessResponse(context, undefined));
  })
  .delete("/auth/sessions", async (context) => {
    const { session, userId } = await requireAuthenticatedUser(context);
    if (!session) {
      throw new BusinessError("BAD_REQUEST", "当前访问令牌不能为空", 400);
    }
    await db
      .delete(authSession)
      .where(and(eq(authSession.userId, userId), ne(authSession.id, session.session.id)));
    return context.json(toAuthSuccessResponse(context, undefined));
  })
  .get("/auth/admin", async (context) => {
    const { profileUser } = await requireAuthenticatedUser(context);
    if (profileUser.role !== "ADMIN") {
      throw new BusinessError("FORBIDDEN", FORBIDDEN_MESSAGE, 403);
    }
    return context.json(toAuthSuccessResponse(context, {
      message: "This is admin-only data",
      user: profileUser,
    }));
  })
  .get("/auth/user", async (context) => {
    const { profileUser } = await requireAuthenticatedUser(context);
    return context.json(toAuthSuccessResponse(context, {
      message: "This is user data",
      user: profileUser,
    }));
  })
  .post("/auth/forgot-password", createRateLimitMiddleware("forgot-password", 3, 3600000), async (context) => {
    const body = parseForgotPasswordBody(await readJsonBody(context));
    const [legacyUser] = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(and(eq(users.email, body.email), isNull(users.deletedAt)))
      .limit(1);
    if (legacyUser) {
      const resetToken = randomBytes(FORGOT_PASSWORD_TOKEN_BYTES).toString("hex");
      await db
        .update(users)
        .set({
          passwordResetToken: resetToken,
          passwordResetExpiresAt: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS),
          updatedAt: new Date(),
        })
        .where(eq(users.id, legacyUser.id));
      authLogger.info("发送密码重置邮件", { email: legacyUser.email });
    }
    return context.json({ success: true }, 201);
  })
  .post("/auth/reset-password", createRateLimitMiddleware("reset-password", 5, 3600000), async (context) => {
    const body = parseResetPasswordBody(await readJsonBody(context));
    const [legacyUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(
        eq(users.passwordResetToken, body.token),
        gt(users.passwordResetExpiresAt, new Date()),
        isNull(users.deletedAt),
      ))
      .limit(1);
    if (!legacyUser) {
      throw new BusinessError("BAD_REQUEST", INVALID_RESET_TOKEN_MESSAGE, 400);
    }
    const scryptPassword = hashPasswordWithScrypt(body.password);
    await db
      .update(users)
      .set({
        password: scryptPassword,
        passwordResetToken: null,
        passwordResetExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, legacyUser.id));
    await db
      .update(authAccount)
      .set({ password: scryptPassword, updatedAt: new Date() })
      .where(and(eq(authAccount.userId, legacyUser.id), eq(authAccount.providerId, "credential")));
    return context.json({ success: true }, 201);
  })
  .get("/csrf/token", (context) => {
    const csrfToken = randomUUID().replace(/-/g, "");
    context.header(
      "Set-Cookie",
      `XSRF-TOKEN=${csrfToken}; Path=/; Max-Age=3600; SameSite=Lax`
    );
    return context.json(toAuthSuccessResponse(context, { csrfToken }));
  });
