import { z } from "zod";
import { BusinessError } from "../errors";
import {
  deviceStatusEnum,
  deviceTypeEnum,
  type DeviceStatusValue,
  type DeviceTypeValue,
} from "../../db/schema";

export const deviceListQuerySchema = z.object({
  search: z.string().optional(),
  status: z.string().optional(),
  page: z.coerce.number().optional().catch(undefined),
  limit: z.coerce.number().optional().catch(undefined),
  deviceGroupId: z.string().optional(),
  type: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.string().optional(),
});

export const deviceCursorQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  status: z.string().optional(),
  type: z.string().optional(),
  deviceGroupId: z.string().optional(),
  sortBy: z.string().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
});

export type DeviceListQuery = z.infer<typeof deviceListQuerySchema>;

export type DeviceCursorQuery = z.infer<typeof deviceCursorQuerySchema>;

const DEVICE_BODY_BAD_REQUEST_STATUS = 400;
const DEVICE_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEVICE_BODY_PROPERTIES = [
  "name",
  "ipAddress",
  "hostname",
  "description",
  "type",
  "status",
  "location",
  "tags",
  "deviceGroupId",
] as const;

type DeviceBodyIssue = {
  property: string;
  messages: string[];
};

export type DeviceCreateBody = {
  name: string;
  ipAddress: string;
  hostname?: string | null;
  description?: string | null;
  type?: DeviceTypeValue | null;
  status?: DeviceStatusValue | null;
  location?: string | null;
  tags?: string[] | null;
  deviceGroupId?: string | null;
};

export type DeviceUpdateBody = {
  name?: string;
  ipAddress?: string;
  hostname?: string | null;
  description?: string | null;
  type?: DeviceTypeValue | null;
  status?: DeviceStatusValue | null;
  location?: string | null;
  tags?: string[] | null;
  deviceGroupId?: string | null;
};

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDeviceIpAddress(value: unknown): boolean {
  if (typeof value !== "string") {
    return false;
  }
  const octets = value.split(".");
  const isIpv4Shape = octets.length === 4 && octets.every((octet) => /^\d{1,3}$/.test(octet));
  const isIpv4Value = isIpv4Shape && octets.every((octet) => Number(octet) <= 255);
  return isIpv4Value || z.ipv6().safeParse(value).success;
}

function pushDeviceNameIssues(value: unknown, issues: DeviceBodyIssue[]): void {
  if (typeof value !== "string") {
    issues.push({
      property: "name",
      messages: ["设备名称长度应在 2-100 之间", "设备名称必须是字符串"],
    });
    return;
  }
  const isNameLengthValid = value.length >= 2 && value.length <= 100;
  if (!isNameLengthValid) {
    issues.push({ property: "name", messages: ["设备名称长度应在 2-100 之间"] });
  }
}

function pushDeviceIpAddressIssues(value: unknown, issues: DeviceBodyIssue[]): void {
  if (!isDeviceIpAddress(value)) {
    issues.push({ property: "ipAddress", messages: ["IP 地址格式不正确"] });
  }
}

function pushDeviceStringIssues(
  property: string,
  value: unknown,
  issues: DeviceBodyIssue[]
): void {
  if (value === undefined || value === null) {
    return;
  }
  if (typeof value !== "string") {
    issues.push({ property, messages: [`${property} must be a string`] });
  }
}

function pushDeviceHostnameIssues(value: unknown, issues: DeviceBodyIssue[]): void {
  if (value === undefined || value === null) {
    return;
  }
  if (typeof value !== "string") {
    issues.push({ property: "hostname", messages: ["主机名必须是字符串"] });
    return;
  }
  if (value.length < 1) {
    issues.push({
      property: "hostname",
      messages: ["hostname must be longer than or equal to 1 characters"],
    });
  }
  if (value.length > 255) {
    issues.push({
      property: "hostname",
      messages: ["hostname must be shorter than or equal to 255 characters"],
    });
  }
}

function pushDeviceEnumIssues(
  property: "type" | "status",
  value: unknown,
  issues: DeviceBodyIssue[]
): void {
  if (value === undefined || value === null) {
    return;
  }
  const allowedValues = property === "type" ? deviceTypeEnum.enumValues : deviceStatusEnum.enumValues;
  const isValueAllowed = allowedValues.includes(value as never);
  if (!isValueAllowed) {
    issues.push({ property, messages: [`${property} must be a valid enum value`] });
  }
}

function pushDeviceTagsIssues(value: unknown, issues: DeviceBodyIssue[]): void {
  if (value === undefined || value === null) {
    return;
  }
  if (!Array.isArray(value)) {
    issues.push({
      property: "tags",
      messages: ["标签必须是字符串数组", "每个标签必须是字符串"],
    });
    return;
  }
  const hasNonStringTag = value.some((tag) => typeof tag !== "string");
  if (hasNonStringTag) {
    issues.push({ property: "tags", messages: ["每个标签必须是字符串"] });
  }
}

function pushDeviceGroupIdIssues(value: unknown, issues: DeviceBodyIssue[]): void {
  if (value === undefined || value === null) {
    return;
  }
  const isUuidValue = typeof value === "string" && DEVICE_UUID_PATTERN.test(value);
  if (!isUuidValue) {
    issues.push({ property: "deviceGroupId", messages: ["设备组 ID 格式不正确"] });
  }
}

function pushUnknownKeyIssues(source: Record<string, unknown>, issues: DeviceBodyIssue[]): void {
  const isKnownProperty = (key: string): boolean =>
    (DEVICE_BODY_PROPERTIES as readonly string[]).includes(key);
  const unknownKeys = Object.keys(source).filter((key) => !isKnownProperty(key));
  for (const key of unknownKeys) {
    issues.push({ property: key, messages: [`property ${key} should not exist`] });
  }
}

function collectDeviceBodyIssues(
  source: Record<string, unknown>,
  isCreateBody: boolean
): DeviceBodyIssue[] {
  const issues: DeviceBodyIssue[] = [];
  if (isCreateBody) {
    pushDeviceNameIssues(source.name, issues);
    pushDeviceIpAddressIssues(source.ipAddress, issues);
  } else {
    if (source.name !== undefined) {
      pushDeviceNameIssues(source.name, issues);
    }
    if (source.ipAddress !== undefined) {
      pushDeviceIpAddressIssues(source.ipAddress, issues);
    }
  }
  pushDeviceHostnameIssues(source.hostname, issues);
  pushDeviceStringIssues("description", source.description, issues);
  pushDeviceEnumIssues("type", source.type, issues);
  pushDeviceEnumIssues("status", source.status, issues);
  pushDeviceStringIssues("location", source.location, issues);
  pushDeviceTagsIssues(source.tags, issues);
  pushDeviceGroupIdIssues(source.deviceGroupId, issues);
  pushUnknownKeyIssues(source, issues);
  return issues;
}

function parseDeviceBody(
  payload: unknown,
  isCreateBody: boolean
): DeviceCreateBody | DeviceUpdateBody {
  const source = isRecordObject(payload) ? payload : {};
  const issues = collectDeviceBodyIssues(source, isCreateBody);
  if (issues.length > 0) {
    const message = issues
      .map((issue) => `${issue.property}: ${issue.messages.join(", ")}`)
      .join(", ");
    throw new BusinessError("BAD_REQUEST", message, DEVICE_BODY_BAD_REQUEST_STATUS);
  }
  return {
    name: source.name as string,
    ipAddress: source.ipAddress as string,
    hostname: source.hostname as string | null | undefined,
    description: source.description as string | null | undefined,
    type: source.type as DeviceTypeValue | null | undefined,
    status: source.status as DeviceStatusValue | null | undefined,
    location: source.location as string | null | undefined,
    tags: source.tags as string[] | null | undefined,
    deviceGroupId: source.deviceGroupId as string | null | undefined,
  };
}

export function parseCreateDeviceBody(payload: unknown): DeviceCreateBody {
  return parseDeviceBody(payload, true) as DeviceCreateBody;
}

export function parseUpdateDeviceBody(payload: unknown): DeviceUpdateBody {
  return parseDeviceBody(payload, false) as DeviceUpdateBody;
}
