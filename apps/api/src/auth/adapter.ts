import {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { APIError, betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { compare as compareBcrypt } from "bcryptjs";
import { db } from "../db";
import { resolveAllowedOrigins } from "../lib/allowed-origins";
import {
  authAccount,
  authSession,
  authUser,
  authVerification,
  users,
} from "../db/schema";

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_SALT_BYTES = 16;
const BCRYPT_HASH_PREFIX = "$2";
const SCRYPT_HASH_PREFIX = "scrypt$";
const DEV_FALLBACK_USER_ID = "cmfqn1ylt00003zqng31cyqtj";
const DEV_FALLBACK_USER_EMAIL = "e2e@freemonitor.dev";
const DEV_FALLBACK_USER_NAME = "E2E User";
const DEV_FALLBACK_USER_ROLE = "USER";
const DEFAULT_DEV_SECRET = "dev-secret-freemonitor-step4-not-for-production-1234567890";
const AUTH_BASE_URL = process.env.BETTER_AUTH_URL || "http://localhost:3002";
const TRUSTED_ORIGINS = resolveAllowedOrigins(process.env.CORS_ORIGIN);

export type AuthSessionUser = {
  id: string;
  email: string;
  name: string;
  role: string;
};

export type AuthSessionResult = {
  user: AuthSessionUser;
  session: {
    id: string;
    expiresAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: Date;
  };
};

export type AuthDevFallbackUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export const AUTH_DEV_FALLBACK_USER: AuthDevFallbackUser = {
  id: DEV_FALLBACK_USER_ID,
  email: DEV_FALLBACK_USER_EMAIL,
  name: DEV_FALLBACK_USER_NAME,
  role: DEV_FALLBACK_USER_ROLE,
  isActive: true,
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
};

export function hashPasswordWithScrypt(password: string): string {
  const salt = randomBytes(SCRYPT_SALT_BYTES);
  const hash = scryptSync(password, salt, SCRYPT_KEY_LENGTH);
  return `${SCRYPT_HASH_PREFIX}${salt.toString("hex")}$${hash.toString("hex")}`;
}

function verifyPasswordWithScrypt(password: string, storedHash: string): boolean {
  const [scheme, saltHex, hashHex] = storedHash.split("$");
  if (scheme !== "scrypt" || saltHex === "" || hashHex === undefined) {
    return false;
  }
  const expectedHash = Buffer.from(hashHex, "hex");
  const actualHash = scryptSync(password, Buffer.from(saltHex, "hex"), SCRYPT_KEY_LENGTH);
  return expectedHash.length === actualHash.length && timingSafeEqual(expectedHash, actualHash);
}

function isBcryptHash(passwordHash: string): boolean {
  return passwordHash.startsWith(BCRYPT_HASH_PREFIX);
}

async function verifyPasswordWithLegacyBridge(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (isBcryptHash(storedHash)) {
    return compareBcrypt(password, storedHash);
  }
  if (storedHash.startsWith(SCRYPT_HASH_PREFIX)) {
    return verifyPasswordWithScrypt(password, storedHash);
  }
  return false;
}

async function bridgeLegacyUserOnSignIn(email: string, password: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const [legacyUser] = await db
    .select()
    .from(users)
    .where(and(eq(users.email, normalizedEmail), isNull(users.deletedAt)))
    .limit(1);
  if (!legacyUser) {
    return;
  }
  if (!legacyUser.isActive) {
    throw new APIError("UNAUTHORIZED", {
      message: "账户已被锁定或不存在，请联系管理员",
    });
  }
  const [existingAuthUser] = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.email, normalizedEmail))
    .limit(1);
  if (existingAuthUser) {
    return;
  }
  const bcryptMatched = await compareBcrypt(password, legacyUser.password);
  if (!bcryptMatched) {
    return;
  }
  await db.insert(authUser).values({
    id: legacyUser.id,
    name: legacyUser.name ?? normalizedEmail,
    email: normalizedEmail,
    emailVerified: false,
    createdAt: legacyUser.createdAt,
    updatedAt: new Date(),
    role: legacyUser.role,
  });
  await db.insert(authAccount).values({
    id: randomUUID(),
    accountId: legacyUser.id,
    providerId: "credential",
    userId: legacyUser.id,
    password: legacyUser.password,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

async function upgradeLegacyPasswordAfterSignIn(
  email: string,
  password: string,
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const [authUserRow] = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.email, normalizedEmail))
    .limit(1);
  if (!authUserRow) {
    return;
  }
  const [accountRow] = await db
    .select({ id: authAccount.id, password: authAccount.password })
    .from(authAccount)
    .where(and(eq(authAccount.userId, authUserRow.id), eq(authAccount.providerId, "credential")))
    .limit(1);
  if (!accountRow?.password || !isBcryptHash(accountRow.password)) {
    return;
  }
  await db
    .update(authAccount)
    .set({ password: hashPasswordWithScrypt(password), updatedAt: new Date() })
    .where(eq(authAccount.id, accountRow.id));
}

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET || DEFAULT_DEV_SECRET,
  baseURL: AUTH_BASE_URL,
  trustedOrigins: TRUSTED_ORIGINS,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: authUser,
      session: authSession,
      account: authAccount,
      verification: authVerification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    password: {
      hash: async (password: string) => hashPasswordWithScrypt(password),
      verify: async (data: { hash: string; password: string }) =>
        verifyPasswordWithLegacyBridge(data.password, data.hash),
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: DEV_FALLBACK_USER_ROLE,
        input: false,
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (context: { path: string; body?: { email?: unknown; password?: unknown } }) => {
      const isSignInRequest = context.path === "/sign-in/email";
      if (!isSignInRequest) {
        return;
      }
      const email = context.body?.email;
      const password = context.body?.password;
      if (typeof email !== "string" || typeof password !== "string") {
        return;
      }
      await bridgeLegacyUserOnSignIn(email, password);
    }),
    after: createAuthMiddleware(async (context) => {
      const isSignInRequest = context.path === "/sign-in/email";
      if (!isSignInRequest) {
        return;
      }
      const email = context.body?.email;
      const password = context.body?.password;
      const returned = context.context?.returned as { user?: { id: string } } | undefined;
      if (typeof email !== "string" || typeof password !== "string") {
        return;
      }
      if (!returned?.user?.id) {
        return;
      }
      await upgradeLegacyPasswordAfterSignIn(email, password);
    }),
  },
});

export async function getSessionFromCookieHeader(
  cookieHeader: string | undefined,
): Promise<AuthSessionResult | null> {
  if (!cookieHeader) {
    return null;
  }
  const requestHeaders = new Headers({ cookie: cookieHeader });
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) {
    return null;
  }
  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
    },
    session: {
      id: session.session.id,
      expiresAt: session.session.expiresAt,
      ipAddress: session.session.ipAddress ?? null,
      userAgent: session.session.userAgent ?? null,
      createdAt: session.session.createdAt,
    },
  };
}
