import { boolean, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const deviceStatusEnum = pgEnum("DeviceStatus", [
  "ONLINE",
  "OFFLINE",
  "DEGRADED",
  "UNKNOWN",
  "MAINTENANCE",
]);

export const deviceTypeEnum = pgEnum("DeviceType", ["SERVER", "ROUTER", "IOT"]);

export type DeviceStatusValue = typeof deviceStatusEnum.enumValues[number];

export type DeviceTypeValue = typeof deviceTypeEnum.enumValues[number];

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
});
