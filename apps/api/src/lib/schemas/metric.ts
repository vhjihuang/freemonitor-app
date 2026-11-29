import { BusinessError } from "../errors";

const METRIC_BODY_BAD_REQUEST_STATUS = 400;
const METRIC_QUERY_BAD_REQUEST_STATUS = 400;
const METRIC_QUERY_MINIMUM_LIMIT = 1;
const METRIC_QUERY_MAXIMUM_LIMIT = 100;

const METRIC_BODY_PROPERTIES = [
  "deviceId",
  "cpu",
  "memory",
  "disk",
  "timestamp",
  "networkIn",
  "networkOut",
  "uptime",
  "temperature",
  "custom",
] as const;

type MetricIssue = {
  property: string;
  messages: string[];
};

type MetricCountIssueLabels = {
  integerMessage: string;
  minimumMessage: string;
  maximumMessage: string;
};

const METRIC_LIST_LIMIT_LABELS: MetricCountIssueLabels = {
  integerMessage: "每页条数必须是整数",
  minimumMessage: "每页条数必须大于等于1",
  maximumMessage: "每页条数不能超过100",
};

const METRIC_CURSOR_LIMIT_LABELS: MetricCountIssueLabels = {
  integerMessage: "limit must be an integer number",
  minimumMessage: "limit must not be less than 1",
  maximumMessage: "limit must not be greater than 100",
};

export type MetricCreateBody = {
  deviceId: string;
  cpu: number;
  memory: number;
  disk: number;
  timestamp?: string;
  networkIn?: number;
  networkOut?: number;
  uptime?: number;
  temperature?: number;
  custom?: unknown;
};

export type MetricListQuery = {
  page: number;
  limit: number;
  sortBy: string;
  sortOrder: "asc" | "desc";
  deviceId?: string;
  startTime?: string;
  endTime?: string;
};

export type MetricCursorQuery = {
  cursor?: string;
  limit: number;
  sortBy: string;
  sortOrder: "asc" | "desc";
  deviceId?: string;
  startTime?: string;
  endTime?: string;
};

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIsoDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function toConvertibleNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsedValue = Number(value);
    if (!Number.isNaN(parsedValue)) {
      return parsedValue;
    }
  }
  return null;
}

function toQueryNumber(value: string | undefined): number | null {
  if (value === undefined) {
    return null;
  }
  const parsedValue = Number(value);
  return Number.isNaN(parsedValue) ? null : parsedValue;
}

function toMetricBadRequestError(issues: MetricIssue[], status: number): BusinessError {
  const message = issues
    .map((issue) => `${issue.property}: ${issue.messages.join(", ")}`)
    .join(", ");
  return new BusinessError("BAD_REQUEST", message, status);
}

function pushMetricUnknownKeyIssues(source: Record<string, unknown>, issues: MetricIssue[]): void {
  const isKnownProperty = (key: string): boolean =>
    (METRIC_BODY_PROPERTIES as readonly string[]).includes(key);
  const unknownKeys = Object.keys(source).filter((key) => !isKnownProperty(key));
  for (const key of unknownKeys) {
    issues.push({ property: key, messages: [`property ${key} should not exist`] });
  }
}

function pushMetricRequiredNumberIssues(
  property: "cpu" | "memory" | "disk",
  value: unknown,
  message: string,
  issues: MetricIssue[]
): void {
  if (toConvertibleNumber(value) === null) {
    issues.push({ property, messages: [message] });
  }
}

function pushMetricOptionalNumberIssues(
  property: "networkIn" | "networkOut" | "temperature",
  value: unknown,
  message: string,
  issues: MetricIssue[]
): void {
  if (value === undefined) {
    return;
  }
  if (toConvertibleNumber(value) === null) {
    issues.push({ property, messages: [message] });
  }
}

function pushMetricUptimeIssues(value: unknown, issues: MetricIssue[]): void {
  if (value === undefined) {
    return;
  }
  const numericValue = toConvertibleNumber(value);
  const hasIntegerValue = numericValue !== null && Number.isInteger(numericValue);
  if (!hasIntegerValue) {
    issues.push({ property: "uptime", messages: ["运行时间必须是整数"] });
  }
}

function collectMetricCreateBodyIssues(source: Record<string, unknown>): MetricIssue[] {
  const issues: MetricIssue[] = [];
  const hasStringDeviceId = typeof source.deviceId === "string";
  const hasNumberDeviceId = typeof source.deviceId === "number";
  if (!hasStringDeviceId && !hasNumberDeviceId) {
    issues.push({ property: "deviceId", messages: ["设备ID必须是字符串"] });
  }
  pushMetricRequiredNumberIssues("cpu", source.cpu, "CPU使用率必须是数字", issues);
  pushMetricRequiredNumberIssues("memory", source.memory, "内存使用率必须是数字", issues);
  pushMetricRequiredNumberIssues("disk", source.disk, "磁盘使用率必须是数字", issues);
  if (source.timestamp !== undefined && source.timestamp !== null && !isIsoDateString(source.timestamp)) {
    issues.push({ property: "timestamp", messages: ["时间戳格式不正确"] });
  }
  pushMetricOptionalNumberIssues("networkIn", source.networkIn, "网络流入必须是数字", issues);
  pushMetricOptionalNumberIssues("networkOut", source.networkOut, "网络流出必须是数字", issues);
  pushMetricUptimeIssues(source.uptime, issues);
  pushMetricOptionalNumberIssues("temperature", source.temperature, "温度必须是数字", issues);
  pushMetricUnknownKeyIssues(source, issues);
  return issues;
}

function toMetricCreateBody(source: Record<string, unknown>): MetricCreateBody {
  return {
    deviceId: typeof source.deviceId === "number" ? String(source.deviceId) : (source.deviceId as string),
    cpu: toConvertibleNumber(source.cpu) as number,
    memory: toConvertibleNumber(source.memory) as number,
    disk: toConvertibleNumber(source.disk) as number,
    timestamp: isIsoDateString(source.timestamp) ? source.timestamp : undefined,
    networkIn: toConvertibleNumber(source.networkIn) ?? undefined,
    networkOut: toConvertibleNumber(source.networkOut) ?? undefined,
    uptime: toConvertibleNumber(source.uptime) ?? undefined,
    temperature: toConvertibleNumber(source.temperature) ?? undefined,
    custom: source.custom,
  };
}

export function parseMetricCreateBody(payload: unknown): MetricCreateBody {
  const source = isRecordObject(payload) ? payload : {};
  const issues = collectMetricCreateBodyIssues(source);
  if (issues.length > 0) {
    throw toMetricBadRequestError(issues, METRIC_BODY_BAD_REQUEST_STATUS);
  }
  return toMetricCreateBody(source);
}

function pushMetricPageIssues(pageValue: number | null, issues: MetricIssue[]): void {
  const messages: string[] = [];
  const hasFiniteNumber = pageValue !== null && Number.isFinite(pageValue);
  const hasIntegerValue = hasFiniteNumber && Number.isInteger(pageValue);
  if (!hasIntegerValue) {
    messages.push("页码必须是整数");
  }
  if (!(hasFiniteNumber && (pageValue as number) >= 1)) {
    messages.push("页码必须大于等于1");
  }
  if (messages.length > 0) {
    issues.push({ property: "page", messages });
  }
}

function pushMetricLimitIssues(
  limitValue: number | null,
  labels: MetricCountIssueLabels,
  issues: MetricIssue[]
): void {
  const messages: string[] = [];
  const hasFiniteNumber = limitValue !== null && Number.isFinite(limitValue);
  const hasIntegerValue = hasFiniteNumber && Number.isInteger(limitValue);
  if (!hasIntegerValue) {
    messages.push(labels.integerMessage);
  }
  if (!(hasFiniteNumber && (limitValue as number) >= METRIC_QUERY_MINIMUM_LIMIT)) {
    messages.push(labels.minimumMessage);
  }
  if (!(hasFiniteNumber && (limitValue as number) <= METRIC_QUERY_MAXIMUM_LIMIT)) {
    messages.push(labels.maximumMessage);
  }
  if (messages.length > 0) {
    issues.push({ property: "limit", messages });
  }
}

function pushMetricTimeQueryIssues(
  property: "startTime" | "endTime",
  value: string | undefined,
  message: string,
  issues: MetricIssue[]
): void {
  if (value === undefined) {
    return;
  }
  if (!isIsoDateString(value)) {
    issues.push({ property, messages: [message] });
  }
}

function pushMetricSortOrderIssues(sortOrder: string | undefined, message: string, issues: MetricIssue[]): void {
  const hasValidSortOrder = sortOrder === undefined || sortOrder === "asc" || sortOrder === "desc";
  if (!hasValidSortOrder) {
    issues.push({ property: "sortOrder", messages: [message] });
  }
}

export function parseMetricListQuery(source: Record<string, string>): MetricListQuery {
  const issues: MetricIssue[] = [];
  const pageValue = source.page === undefined ? 1 : toQueryNumber(source.page);
  const limitValue = source.limit === undefined ? 20 : toQueryNumber(source.limit);
  pushMetricPageIssues(pageValue, issues);
  pushMetricLimitIssues(limitValue, METRIC_LIST_LIMIT_LABELS, issues);
  pushMetricSortOrderIssues(source.sortOrder, "排序方式只能是 asc 或 desc", issues);
  pushMetricTimeQueryIssues("startTime", source.startTime, "开始时间格式不正确", issues);
  pushMetricTimeQueryIssues("endTime", source.endTime, "结束时间格式不正确", issues);
  if (issues.length > 0) {
    throw toMetricBadRequestError(issues, METRIC_QUERY_BAD_REQUEST_STATUS);
  }
  return {
    page: pageValue as number,
    limit: limitValue as number,
    sortBy: source.sortBy ?? "timestamp",
    sortOrder: source.sortOrder === "asc" ? "asc" : "desc",
    deviceId: source.deviceId,
    startTime: source.startTime,
    endTime: source.endTime,
  };
}

export function parseMetricCursorQuery(source: Record<string, string>): MetricCursorQuery {
  const issues: MetricIssue[] = [];
  const limitValue = source.limit === undefined ? 10 : toQueryNumber(source.limit);
  pushMetricLimitIssues(limitValue, METRIC_CURSOR_LIMIT_LABELS, issues);
  pushMetricSortOrderIssues(
    source.sortOrder,
    "sortOrder must be one of the following values: asc, desc",
    issues
  );
  if (issues.length > 0) {
    throw toMetricBadRequestError(issues, METRIC_QUERY_BAD_REQUEST_STATUS);
  }
  return {
    cursor: source.cursor,
    limit: limitValue as number,
    sortBy: source.sortBy ?? "timestamp",
    sortOrder: source.sortOrder === "asc" ? "asc" : "desc",
    deviceId: source.deviceId,
    startTime: source.startTime,
    endTime: source.endTime,
  };
}
