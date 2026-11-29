import {
  eachValueMustBeStringText,
  isRecordObject,
  mustBeArrayText,
  mustBeEnumText,
  mustBeStringText,
  pushUnknownKeyIssues,
  shouldNotBeEmptyText,
  toAlertBadRequestError,
  toCoercibleString,
  type AlertIssue,
} from "./alert";

const ALERT_SEVERITY_VALUES = ["INFO", "WARNING", "ERROR", "CRITICAL"] as const;
const ALERT_TYPE_VALUES = ["CPU", "MEMORY", "DISK", "NETWORK", "OFFLINE", "CUSTOM"] as const;
const ALERT_SOLUTION_TYPE_VALUES = ["FIXED", "FALSE_POSITIVE", "DUPLICATE", "IGNORED"] as const;

const ALERT_BODY_PROPERTIES = ["deviceId", "message", "severity", "type", "timestamp"] as const;
const ALERT_ACK_BODY_PROPERTIES = ["alertId", "comment"] as const;
const ALERT_BULK_ACK_BODY_PROPERTIES = ["alertIds", "comment"] as const;
const ALERT_RESOLVE_BODY_PROPERTIES = ["alertId", "solutionType", "comment"] as const;
const ALERT_BULK_RESOLVE_BODY_PROPERTIES = ["alertIds", "solutionType", "comment"] as const;

const ACK_COMMENT_MESSAGE = "处理意见长度必须在10-500字符之间";
const RESOLVE_COMMENT_MESSAGE = "解决说明长度必须在20-1000字符之间";
const ACK_COMMENT_MIN_LENGTH = 10;
const ACK_COMMENT_MAX_LENGTH = 500;
const RESOLVE_COMMENT_MIN_LENGTH = 20;
const RESOLVE_COMMENT_MAX_LENGTH = 1000;

export type CreateAlertBody = {
  deviceId: string;
  message: string;
  severity: (typeof ALERT_SEVERITY_VALUES)[number];
  type?: (typeof ALERT_TYPE_VALUES)[number];
  timestamp?: string;
};

export type AcknowledgeAlertBody = {
  alertId: string;
  comment: string;
};

export type BulkAcknowledgeAlertBody = {
  alertIds: string[];
  comment: string;
};

export type ResolveAlertBody = {
  alertId: string;
  solutionType: (typeof ALERT_SOLUTION_TYPE_VALUES)[number];
  comment: string;
};

export type BulkResolveAlertBody = {
  alertIds: string[];
  solutionType: (typeof ALERT_SOLUTION_TYPE_VALUES)[number];
  comment: string;
};

function collectCreateAlertIssues(source: Record<string, unknown>): AlertIssue[] {
  const issues: AlertIssue[] = [];
  const hasStringDeviceId = typeof source.deviceId === "string";
  const hasNumberDeviceId = typeof source.deviceId === "number";
  if (!hasStringDeviceId && !hasNumberDeviceId) {
    issues.push({ property: "deviceId", messages: ["设备ID必须是字符串"] });
  }
  if (typeof source.message !== "string") {
    issues.push({ property: "message", messages: ["告警消息必须是字符串"] });
  }
  const severityText = toCoercibleString(source.severity);
  const hasValidSeverity =
    severityText !== null &&
    (ALERT_SEVERITY_VALUES as readonly string[]).includes(severityText);
  if (!hasValidSeverity) {
    issues.push({
      property: "severity",
      messages: ["告警严重程度必须是 INFO, WARNING, ERROR, CRITICAL 之一"],
    });
  }
  if (source.type !== undefined && source.type !== null) {
    const typeText = toCoercibleString(source.type);
    const hasValidType =
      typeText !== null && (ALERT_TYPE_VALUES as readonly string[]).includes(typeText);
    if (!hasValidType) {
      issues.push({
        property: "type",
        messages: ["告警类型必须是 CPU, MEMORY, DISK, NETWORK, OFFLINE, CUSTOM 之一"],
      });
    }
  }
  if (source.timestamp !== undefined && source.timestamp !== null) {
    const timestampText = toCoercibleString(source.timestamp);
    if (timestampText === null) {
      issues.push({ property: "timestamp", messages: [mustBeStringText("timestamp")] });
    }
  }
  pushUnknownKeyIssues(source, ALERT_BODY_PROPERTIES, issues);
  return issues;
}

function toCreateAlertBody(source: Record<string, unknown>): CreateAlertBody {
  return {
    deviceId:
      typeof source.deviceId === "number" ? String(source.deviceId) : (source.deviceId as string),
    message: source.message as string,
    severity: toCoercibleString(source.severity) as CreateAlertBody["severity"],
    type:
      source.type === undefined || source.type === null
        ? undefined
        : (toCoercibleString(source.type) as CreateAlertBody["type"]),
    timestamp: toCoercibleString(source.timestamp) ?? undefined,
  };
}

export function parseCreateAlertBody(payload: unknown): CreateAlertBody {
  const source = isRecordObject(payload) ? payload : {};
  const issues = collectCreateAlertIssues(source);
  if (issues.length > 0) {
    throw toAlertBadRequestError(issues);
  }
  return toCreateAlertBody(source);
}

function collectAlertIdIssues(value: unknown, issues: AlertIssue[]): void {
  const messages: string[] = [];
  const isEmptyValue = value === undefined || value === null || value === "";
  if (isEmptyValue) {
    messages.push(shouldNotBeEmptyText("alertId"));
  }
  if (typeof value !== "string") {
    messages.push(mustBeStringText("alertId"));
  }
  if (messages.length > 0) {
    issues.push({ property: "alertId", messages });
  }
}

function collectCommentIssues(
  value: unknown,
  minLength: number,
  maxLength: number,
  lengthMessage: string,
  issues: AlertIssue[]
): void {
  const messages: string[] = [];
  const hasStringValue = typeof value === "string";
  const isLengthValid =
    hasStringValue &&
    (value as string).length >= minLength &&
    (value as string).length <= maxLength;
  if (!isLengthValid) {
    messages.push(lengthMessage);
  }
  if (!hasStringValue) {
    messages.push(mustBeStringText("comment"));
  }
  if (messages.length > 0) {
    issues.push({ property: "comment", messages });
  }
}

function collectSolutionTypeIssues(value: unknown, issues: AlertIssue[]): void {
  const messages: string[] = [];
  const solutionText = toCoercibleString(value);
  const hasValidSolution =
    solutionText !== null &&
    (ALERT_SOLUTION_TYPE_VALUES as readonly string[]).includes(solutionText);
  if (!hasValidSolution) {
    messages.push(mustBeEnumText("solutionType"));
  }
  if (value === undefined || value === null || value === "") {
    messages.push(shouldNotBeEmptyText("solutionType"));
  }
  if (solutionText === null) {
    messages.push(mustBeStringText("solutionType"));
  }
  if (messages.length > 0) {
    issues.push({ property: "solutionType", messages });
  }
}

function collectAlertIdsIssues(value: unknown, issues: AlertIssue[]): void {
  const messages: string[] = [];
  const isArrayValue = Array.isArray(value);
  const hasStringItems = isArrayValue && value.every((item) => typeof item === "string");
  if (!hasStringItems) {
    messages.push(eachValueMustBeStringText("alertIds"));
  }
  if (!isArrayValue) {
    messages.push(mustBeArrayText("alertIds"));
  }
  if (messages.length > 0) {
    issues.push({ property: "alertIds", messages });
  }
}

export function parseAcknowledgeAlertBody(payload: unknown): AcknowledgeAlertBody {
  const source = isRecordObject(payload) ? payload : {};
  const issues: AlertIssue[] = [];
  collectAlertIdIssues(source.alertId, issues);
  collectCommentIssues(
    source.comment,
    ACK_COMMENT_MIN_LENGTH,
    ACK_COMMENT_MAX_LENGTH,
    ACK_COMMENT_MESSAGE,
    issues
  );
  pushUnknownKeyIssues(source, ALERT_ACK_BODY_PROPERTIES, issues);
  if (issues.length > 0) {
    throw toAlertBadRequestError(issues);
  }
  return { alertId: source.alertId as string, comment: source.comment as string };
}

export function parseBulkAcknowledgeAlertBody(payload: unknown): BulkAcknowledgeAlertBody {
  const source = isRecordObject(payload) ? payload : {};
  const issues: AlertIssue[] = [];
  collectAlertIdsIssues(source.alertIds, issues);
  collectCommentIssues(
    source.comment,
    ACK_COMMENT_MIN_LENGTH,
    ACK_COMMENT_MAX_LENGTH,
    ACK_COMMENT_MESSAGE,
    issues
  );
  pushUnknownKeyIssues(source, ALERT_BULK_ACK_BODY_PROPERTIES, issues);
  if (issues.length > 0) {
    throw toAlertBadRequestError(issues);
  }
  return { alertIds: source.alertIds as string[], comment: source.comment as string };
}

export function parseResolveAlertBody(payload: unknown): ResolveAlertBody {
  const source = isRecordObject(payload) ? payload : {};
  const issues: AlertIssue[] = [];
  collectAlertIdIssues(source.alertId, issues);
  collectSolutionTypeIssues(source.solutionType, issues);
  collectCommentIssues(
    source.comment,
    RESOLVE_COMMENT_MIN_LENGTH,
    RESOLVE_COMMENT_MAX_LENGTH,
    RESOLVE_COMMENT_MESSAGE,
    issues
  );
  pushUnknownKeyIssues(source, ALERT_RESOLVE_BODY_PROPERTIES, issues);
  if (issues.length > 0) {
    throw toAlertBadRequestError(issues);
  }
  return {
    alertId: source.alertId as string,
    solutionType: toCoercibleString(source.solutionType) as ResolveAlertBody["solutionType"],
    comment: source.comment as string,
  };
}

export function parseBulkResolveAlertBody(payload: unknown): BulkResolveAlertBody {
  const source = isRecordObject(payload) ? payload : {};
  const issues: AlertIssue[] = [];
  collectAlertIdsIssues(source.alertIds, issues);
  collectSolutionTypeIssues(source.solutionType, issues);
  collectCommentIssues(
    source.comment,
    RESOLVE_COMMENT_MIN_LENGTH,
    RESOLVE_COMMENT_MAX_LENGTH,
    RESOLVE_COMMENT_MESSAGE,
    issues
  );
  pushUnknownKeyIssues(source, ALERT_BULK_RESOLVE_BODY_PROPERTIES, issues);
  if (issues.length > 0) {
    throw toAlertBadRequestError(issues);
  }
  return {
    alertIds: source.alertIds as string[],
    solutionType: toCoercibleString(source.solutionType) as BulkResolveAlertBody["solutionType"],
    comment: source.comment as string,
  };
}
