CREATE TYPE "public"."AlertSeverity" AS ENUM('INFO', 'WARNING', 'ERROR', 'CRITICAL');--> statement-breakpoint
CREATE TYPE "public"."AlertStatus" AS ENUM('UNACKNOWLEDGED', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED');--> statement-breakpoint
CREATE TYPE "public"."AlertType" AS ENUM('CPU', 'MEMORY', 'DISK', 'NETWORK', 'OFFLINE', 'CUSTOM');--> statement-breakpoint
CREATE TYPE "public"."DeviceStatus" AS ENUM('ONLINE', 'OFFLINE', 'DEGRADED', 'UNKNOWN', 'MAINTENANCE');--> statement-breakpoint
CREATE TYPE "public"."DeviceType" AS ENUM('SERVER', 'ROUTER', 'IOT');--> statement-breakpoint
CREATE TYPE "public"."UserRole" AS ENUM('ADMIN', 'USER', 'VIEWER', 'OPERATOR');--> statement-breakpoint
CREATE TABLE "alerts" (
	"id" text PRIMARY KEY NOT NULL,
	"deviceId" text NOT NULL,
	"message" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"type" "AlertType" NOT NULL,
	"isResolved" boolean DEFAULT false NOT NULL,
	"resolvedAt" timestamp (3),
	"acknowledgedAt" timestamp (3),
	"metadata" jsonb,
	"userId" text,
	"updatedAt" timestamp (3) NOT NULL,
	"severity" "AlertSeverity" DEFAULT 'ERROR' NOT NULL,
	"acknowledgeComment" text,
	"acknowledgedBy" text,
	"status" "AlertStatus" DEFAULT 'UNACKNOWLEDGED' NOT NULL,
	"resolveComment" text,
	"resolvedBy" text,
	"solutionType" text
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"accountId" text NOT NULL,
	"providerId" text NOT NULL,
	"userId" text NOT NULL,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp (3),
	"refreshTokenExpiresAt" timestamp (3),
	"scope" text,
	"password" text,
	"createdAt" timestamp (3) NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"token" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"userId" text NOT NULL,
	CONSTRAINT "session_token_key" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"emailVerified" boolean DEFAULT false NOT NULL,
	"image" text,
	"createdAt" timestamp (3) NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"role" text DEFAULT 'USER' NOT NULL,
	CONSTRAINT "user_email_key" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"createdAt" timestamp (3),
	"updatedAt" timestamp (3)
);
--> statement-breakpoint
CREATE TABLE "device_groups" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"isActive" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "devices" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"hostname" text NOT NULL,
	"ipAddress" text NOT NULL,
	"isActive" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"description" text,
	"status" "DeviceStatus" DEFAULT 'UNKNOWN' NOT NULL,
	"location" text,
	"tags" text[],
	"lastSeen" timestamp (3),
	"userId" text,
	"deviceGroupId" text,
	"type" "DeviceType",
	CONSTRAINT "devices_userId_hostname_key" UNIQUE("userId","hostname"),
	CONSTRAINT "devices_userId_ipAddress_key" UNIQUE("userId","ipAddress")
);
--> statement-breakpoint
CREATE TABLE "metric_history" (
	"id" text PRIMARY KEY NOT NULL,
	"deviceId" text NOT NULL,
	"cpu" double precision NOT NULL,
	"memory" double precision NOT NULL,
	"disk" double precision NOT NULL,
	"timestamp" timestamp (6) with time zone NOT NULL,
	"networkIn" double precision,
	"networkOut" double precision,
	"uptime" integer,
	"temperature" double precision,
	"custom" jsonb,
	"aggregationLevel" text
);
--> statement-breakpoint
CREATE TABLE "metrics" (
	"id" text PRIMARY KEY NOT NULL,
	"deviceId" text NOT NULL,
	"cpu" double precision NOT NULL,
	"memory" double precision NOT NULL,
	"disk" double precision NOT NULL,
	"timestamp" timestamp (6) with time zone DEFAULT now() NOT NULL,
	"networkIn" double precision,
	"networkOut" double precision,
	"uptime" integer,
	"temperature" double precision,
	"custom" jsonb
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"password" text NOT NULL,
	"name" text,
	"role" "UserRole" DEFAULT 'USER' NOT NULL,
	"isActive" boolean DEFAULT true NOT NULL,
	"lastLoginAt" timestamp (3),
	"failedLoginAttempts" integer DEFAULT 0 NOT NULL,
	"lockedUntil" timestamp (3),
	"mfaEnabled" boolean DEFAULT false NOT NULL,
	"mfaSecret" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"deletedAt" timestamp (3),
	"passwordResetExpiresAt" timestamp (3),
	"passwordResetToken" text,
	CONSTRAINT "users_email_key" UNIQUE("email"),
	CONSTRAINT "users_passwordResetToken_key" UNIQUE("passwordResetToken")
);
--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_deviceGroupId_fkey" FOREIGN KEY ("deviceGroupId") REFERENCES "public"."device_groups"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "metric_history" ADD CONSTRAINT "metric_history_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "metrics" ADD CONSTRAINT "metrics_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "alerts_deviceId_idx" ON "alerts" USING btree ("deviceId");--> statement-breakpoint
CREATE INDEX "alerts_isResolved_idx" ON "alerts" USING btree ("isResolved");--> statement-breakpoint
CREATE INDEX "alerts_severity_idx" ON "alerts" USING btree ("severity");--> statement-breakpoint
CREATE INDEX "alerts_type_idx" ON "alerts" USING btree ("type");--> statement-breakpoint
CREATE INDEX "alerts_createdAt_idx" ON "alerts" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "alerts_resolvedAt_idx" ON "alerts" USING btree ("resolvedAt");--> statement-breakpoint
CREATE INDEX "alerts_deviceId_isResolved_idx" ON "alerts" USING btree ("deviceId","isResolved");--> statement-breakpoint
CREATE INDEX "alerts_isResolved_severity_createdAt_idx" ON "alerts" USING btree ("isResolved","severity","createdAt");--> statement-breakpoint
CREATE INDEX "alerts_type_isResolved_idx" ON "alerts" USING btree ("type","isResolved");--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "device_groups_name_idx" ON "device_groups" USING btree ("name");--> statement-breakpoint
CREATE INDEX "device_groups_isActive_idx" ON "device_groups" USING btree ("isActive");--> statement-breakpoint
CREATE INDEX "device_groups_name_isActive_idx" ON "device_groups" USING btree ("name","isActive");--> statement-breakpoint
CREATE INDEX "devices_isActive_idx" ON "devices" USING btree ("isActive");--> statement-breakpoint
CREATE INDEX "devices_status_idx" ON "devices" USING btree ("status");--> statement-breakpoint
CREATE INDEX "devices_lastSeen_idx" ON "devices" USING btree ("lastSeen");--> statement-breakpoint
CREATE INDEX "devices_userId_idx" ON "devices" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "devices_deviceGroupId_idx" ON "devices" USING btree ("deviceGroupId");--> statement-breakpoint
CREATE INDEX "devices_ipAddress_idx" ON "devices" USING btree ("ipAddress");--> statement-breakpoint
CREATE INDEX "devices_hostname_idx" ON "devices" USING btree ("hostname");--> statement-breakpoint
CREATE INDEX "metric_history_deviceId_idx" ON "metric_history" USING btree ("deviceId");--> statement-breakpoint
CREATE INDEX "metric_history_timestamp_idx" ON "metric_history" USING btree ("timestamp");--> statement-breakpoint
CREATE INDEX "metric_history_deviceId_timestamp_idx" ON "metric_history" USING btree ("deviceId","timestamp");--> statement-breakpoint
CREATE INDEX "metric_history_aggregationLevel_idx" ON "metric_history" USING btree ("aggregationLevel");--> statement-breakpoint
CREATE INDEX "metrics_deviceId_idx" ON "metrics" USING btree ("deviceId");--> statement-breakpoint
CREATE INDEX "metrics_timestamp_idx" ON "metrics" USING btree ("timestamp");--> statement-breakpoint
CREATE INDEX "metrics_deviceId_timestamp_idx" ON "metrics" USING btree ("deviceId","timestamp");--> statement-breakpoint
CREATE INDEX "metrics_deviceId_timestamp_cpu_idx" ON "metrics" USING btree ("deviceId","timestamp","cpu");--> statement-breakpoint
CREATE INDEX "metrics_deviceId_timestamp_disk_idx" ON "metrics" USING btree ("deviceId","timestamp","disk");--> statement-breakpoint
CREATE INDEX "metrics_deviceId_timestamp_memory_idx" ON "metrics" USING btree ("deviceId","timestamp","memory");--> statement-breakpoint
CREATE INDEX "metrics_timestamp_deviceId_idx" ON "metrics" USING btree ("timestamp","deviceId");--> statement-breakpoint
CREATE INDEX "users_email_idx" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "users_isActive_idx" ON "users" USING btree ("isActive");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "users_lastLoginAt_idx" ON "users" USING btree ("lastLoginAt");--> statement-breakpoint
CREATE INDEX "users_lockedUntil_idx" ON "users" USING btree ("lockedUntil");--> statement-breakpoint
CREATE INDEX "users_email_isActive_idx" ON "users" USING btree ("email","isActive");