import {
  boolean,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

export const alertStatusEnum = pgEnum("AlertStatus", [
  "UNACKNOWLEDGED",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
  "RESOLVED",
]);

export const alertSeverityEnum = pgEnum("AlertSeverity", [
  "INFO",
  "WARNING",
  "ERROR",
  "CRITICAL",
]);

export const alertTypeEnum = pgEnum("AlertType", [
  "CPU",
  "MEMORY",
  "DISK",
  "NETWORK",
  "OFFLINE",
  "CUSTOM",
]);

export const deviceStatusEnum = pgEnum("DeviceStatus", [
  "ONLINE",
  "OFFLINE",
  "DEGRADED",
  "UNKNOWN",
  "MAINTENANCE",
]);

export const deviceTypeEnum = pgEnum("DeviceType", ["SERVER", "ROUTER", "IOT"]);

export const userRoleEnum = pgEnum("UserRole", [
  "ADMIN",
  "USER",
  "VIEWER",
  "OPERATOR",
]);

export type DeviceStatusValue = typeof deviceStatusEnum.enumValues[number];

export type DeviceTypeValue = typeof deviceTypeEnum.enumValues[number];

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  password: text("password").notNull(),
  name: text("name"),
  role: userRoleEnum("role").notNull().default("USER"),
  isActive: boolean("isActive").notNull().default(true),
  lastLoginAt: timestamp("lastLoginAt", { precision: 3 }),
  failedLoginAttempts: integer("failedLoginAttempts").notNull().default(0),
  lockedUntil: timestamp("lockedUntil", { precision: 3 }),
  mfaEnabled: boolean("mfaEnabled").notNull().default(false),
  mfaSecret: text("mfaSecret"),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3 }).notNull(),
  deletedAt: timestamp("deletedAt", { precision: 3 }),
  passwordResetExpiresAt: timestamp("passwordResetExpiresAt", { precision: 3 }),
  passwordResetToken: text("passwordResetToken"),
}, (table) => [
  unique("users_email_key").on(table.email),
  unique("users_passwordResetToken_key").on(table.passwordResetToken),
  index("users_email_idx").on(table.email),
  index("users_isActive_idx").on(table.isActive),
  index("users_role_idx").on(table.role),
  index("users_lastLoginAt_idx").on(table.lastLoginAt),
  index("users_lockedUntil_idx").on(table.lockedUntil),
  index("users_email_isActive_idx").on(table.email, table.isActive),
]);

export const deviceGroups = pgTable("device_groups", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3 }).notNull(),
}, (table) => [
  index("device_groups_name_idx").on(table.name),
  index("device_groups_isActive_idx").on(table.isActive),
  index("device_groups_name_isActive_idx").on(table.name, table.isActive),
]);

export const devices = pgTable("devices", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  hostname: text("hostname").notNull(),
  ipAddress: text("ipAddress").notNull(),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3 }).notNull(),
  description: text("description"),
  status: deviceStatusEnum("status").notNull().default("UNKNOWN"),
  location: text("location"),
  tags: text("tags").array(),
  lastSeen: timestamp("lastSeen", { precision: 3 }),
  userId: text("userId"),
  deviceGroupId: text("deviceGroupId"),
  type: deviceTypeEnum("type"),
}, (table) => [
  unique("devices_userId_hostname_key").on(table.userId, table.hostname),
  unique("devices_userId_ipAddress_key").on(table.userId, table.ipAddress),
  index("devices_isActive_idx").on(table.isActive),
  index("devices_status_idx").on(table.status),
  index("devices_lastSeen_idx").on(table.lastSeen),
  index("devices_userId_idx").on(table.userId),
  index("devices_deviceGroupId_idx").on(table.deviceGroupId),
  index("devices_ipAddress_idx").on(table.ipAddress),
  index("devices_hostname_idx").on(table.hostname),
  foreignKey({
    name: "devices_userId_fkey",
    columns: [table.userId],
    foreignColumns: [users.id],
  }).onDelete("set null").onUpdate("cascade"),
  foreignKey({
    name: "devices_deviceGroupId_fkey",
    columns: [table.deviceGroupId],
    foreignColumns: [deviceGroups.id],
  }).onDelete("set null").onUpdate("cascade"),
]);

export const metrics = pgTable("metrics", {
  id: text("id").primaryKey(),
  deviceId: text("deviceId").notNull(),
  cpu: doublePrecision("cpu").notNull(),
  memory: doublePrecision("memory").notNull(),
  disk: doublePrecision("disk").notNull(),
  timestamp: timestamp("timestamp", { precision: 6, withTimezone: true })
    .notNull()
    .defaultNow(),
  networkIn: doublePrecision("networkIn"),
  networkOut: doublePrecision("networkOut"),
  uptime: integer("uptime"),
  temperature: doublePrecision("temperature"),
  custom: jsonb("custom"),
}, (table) => [
  index("metrics_deviceId_idx").on(table.deviceId),
  index("metrics_timestamp_idx").on(table.timestamp),
  index("metrics_deviceId_timestamp_idx").on(table.deviceId, table.timestamp),
  index("metrics_deviceId_timestamp_cpu_idx").on(
    table.deviceId,
    table.timestamp,
    table.cpu,
  ),
  index("metrics_deviceId_timestamp_disk_idx").on(
    table.deviceId,
    table.timestamp,
    table.disk,
  ),
  index("metrics_deviceId_timestamp_memory_idx").on(
    table.deviceId,
    table.timestamp,
    table.memory,
  ),
  index("metrics_timestamp_deviceId_idx").on(table.timestamp, table.deviceId),
  foreignKey({
    name: "metrics_deviceId_fkey",
    columns: [table.deviceId],
    foreignColumns: [devices.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const metricHistory = pgTable("metric_history", {
  id: text("id").primaryKey(),
  deviceId: text("deviceId").notNull(),
  cpu: doublePrecision("cpu").notNull(),
  memory: doublePrecision("memory").notNull(),
  disk: doublePrecision("disk").notNull(),
  timestamp: timestamp("timestamp", { precision: 6, withTimezone: true })
    .notNull(),
  networkIn: doublePrecision("networkIn"),
  networkOut: doublePrecision("networkOut"),
  uptime: integer("uptime"),
  temperature: doublePrecision("temperature"),
  custom: jsonb("custom"),
  aggregationLevel: text("aggregationLevel"),
}, (table) => [
  index("metric_history_deviceId_idx").on(table.deviceId),
  index("metric_history_timestamp_idx").on(table.timestamp),
  index("metric_history_deviceId_timestamp_idx").on(
    table.deviceId,
    table.timestamp,
  ),
  index("metric_history_aggregationLevel_idx").on(table.aggregationLevel),
  foreignKey({
    name: "metric_history_deviceId_fkey",
    columns: [table.deviceId],
    foreignColumns: [devices.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const alerts = pgTable("alerts", {
  id: text("id").primaryKey(),
  deviceId: text("deviceId").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
  type: alertTypeEnum("type").notNull(),
  isResolved: boolean("isResolved").notNull().default(false),
  resolvedAt: timestamp("resolvedAt", { precision: 3 }),
  acknowledgedAt: timestamp("acknowledgedAt", { precision: 3 }),
  metadata: jsonb("metadata"),
  userId: text("userId"),
  updatedAt: timestamp("updatedAt", { precision: 3 }).notNull(),
  severity: alertSeverityEnum("severity").notNull().default("ERROR"),
  acknowledgeComment: text("acknowledgeComment"),
  acknowledgedBy: text("acknowledgedBy"),
  status: alertStatusEnum("status").notNull().default("UNACKNOWLEDGED"),
  resolveComment: text("resolveComment"),
  resolvedBy: text("resolvedBy"),
  solutionType: text("solutionType"),
}, (table) => [
  index("alerts_deviceId_idx").on(table.deviceId),
  index("alerts_isResolved_idx").on(table.isResolved),
  index("alerts_severity_idx").on(table.severity),
  index("alerts_type_idx").on(table.type),
  index("alerts_createdAt_idx").on(table.createdAt),
  index("alerts_resolvedAt_idx").on(table.resolvedAt),
  index("alerts_deviceId_isResolved_idx").on(table.deviceId, table.isResolved),
  index("alerts_isResolved_severity_createdAt_idx").on(
    table.isResolved,
    table.severity,
    table.createdAt,
  ),
  index("alerts_type_isResolved_idx").on(table.type, table.isResolved),
  foreignKey({
    name: "alerts_deviceId_fkey",
    columns: [table.deviceId],
    foreignColumns: [devices.id],
  }).onDelete("cascade").onUpdate("cascade"),
  foreignKey({
    name: "alerts_userId_fkey",
    columns: [table.userId],
    foreignColumns: [users.id],
  }).onDelete("set null").onUpdate("cascade"),
]);

export const authUser = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  emailVerified: boolean("emailVerified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull(),
  updatedAt: timestamp("updatedAt", { precision: 3 }).notNull(),
  role: text("role").notNull().default("USER"),
}, (table) => [
  unique("user_email_key").on(table.email),
]);

export const authSession = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expiresAt", { precision: 3 }).notNull(),
  token: text("token").notNull(),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull(),
  updatedAt: timestamp("updatedAt", { precision: 3 }).notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId").notNull(),
}, (table) => [
  unique("session_token_key").on(table.token),
  index("session_userId_idx").on(table.userId),
  foreignKey({
    name: "session_userId_fkey",
    columns: [table.userId],
    foreignColumns: [authUser.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const authAccount = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId").notNull(),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: timestamp("accessTokenExpiresAt", { precision: 3 }),
  refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt", { precision: 3 }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull(),
  updatedAt: timestamp("updatedAt", { precision: 3 }).notNull(),
}, (table) => [
  index("account_userId_idx").on(table.userId),
  foreignKey({
    name: "account_userId_fkey",
    columns: [table.userId],
    foreignColumns: [authUser.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const authVerification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expiresAt", { precision: 3 }).notNull(),
  createdAt: timestamp("createdAt", { precision: 3 }),
  updatedAt: timestamp("updatedAt", { precision: 3 }),
});
