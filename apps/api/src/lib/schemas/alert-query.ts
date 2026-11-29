import {
  eachValueMustBeStringText,
  mustBeEnumText,
  mustBeIntegerText,
  mustNotBeGreaterText,
  mustNotBeLessText,
  toAlertBadRequestError,
  toQueryNumber,
  type AlertIssue,
} from "./alert";

const ALERT_SORT_ORDER_VALUES = ["asc", "desc"] as const;
const ALERT_LIST_LIMIT_MAX = 50;
const ALERT_CURSOR_LIMIT_MAX = 100;

export type AlertListQuery = {
  page: number;
  limit: number;
  sortBy: string;
  sortOrder: "asc" | "desc";
  severityIn?: string[];
  deviceId?: string;
  deviceName?: string;
  type?: string;
  isResolved?: boolean;
  status?: string;
  startTime?: string;
  endTime?: string;
};

export type AlertCursorQuery = {
  cursor?: string;
  limit: number;
  sortBy: string;
  sortOrder: "asc" | "desc";
  severitySingle?: string;
  deviceId?: string;
  deviceName?: string;
  type?: string;
  isResolvedFlag?: string;
  status?: string;
  startTime?: string;
  endTime?: string;
};

function toImplicitBoolean(value: string): boolean {
  if (value === "" || value === "false" || value === "0") {
    return false;
  }
  return true;
}

function collectPageIssues(pageValue: number | null, issues: AlertIssue[]): void {
  const messages: string[] = [];
  const hasFiniteValue = pageValue !== null && Number.isFinite(pageValue);
  if (!(hasFiniteValue && (pageValue as number) >= 1)) {
    messages.push(mustNotBeLessText("page"));
  }
  if (!(hasFiniteValue && Number.isInteger(pageValue))) {
    messages.push(mustBeIntegerText("page"));
  }
  if (messages.length > 0) {
    issues.push({ property: "page", messages });
  }
}

function collectLimitIssues(
  limitValue: number | null,
  maxValue: number,
  issues: AlertIssue[]
): void {
  const messages: string[] = [];
  const hasFiniteValue = limitValue !== null && Number.isFinite(limitValue);
  if (!(hasFiniteValue && (limitValue as number) <= maxValue)) {
    messages.push(mustNotBeGreaterText("limit", maxValue));
  }
  if (!(hasFiniteValue && (limitValue as number) >= 1)) {
    messages.push(mustNotBeLessText("limit"));
  }
  if (!(hasFiniteValue && Number.isInteger(limitValue))) {
    messages.push(mustBeIntegerText("limit"));
  }
  if (messages.length > 0) {
    issues.push({ property: "limit", messages });
  }
}

function collectSortOrderIssues(sortOrder: string | undefined, issues: AlertIssue[]): void {
  const hasValidSortOrder =
    sortOrder === undefined || (ALERT_SORT_ORDER_VALUES as readonly string[]).includes(sortOrder);
  if (!hasValidSortOrder) {
    issues.push({ property: "sortOrder", messages: [mustBeEnumText("sortOrder")] });
  }
}

function collectSeverityArrayIssues(
  severityValues: string[] | undefined,
  issues: AlertIssue[]
): void {
  if (severityValues === undefined) {
    return;
  }
  const hasStringItems = severityValues.every((item) => typeof item === "string");
  if (!hasStringItems) {
    issues.push({ property: "severity", messages: [eachValueMustBeStringText("severity")] });
  }
}

export function parseAlertListQuery(
  source: Record<string, string>,
  severityValues: string[] | undefined
): AlertListQuery {
  const issues: AlertIssue[] = [];
  const pageValue = source.page === undefined ? 1 : toQueryNumber(source.page);
  const limitValue = source.limit === undefined ? 10 : toQueryNumber(source.limit);
  collectPageIssues(pageValue, issues);
  collectLimitIssues(limitValue, ALERT_LIST_LIMIT_MAX, issues);
  collectSeverityArrayIssues(severityValues, issues);
  collectSortOrderIssues(source.sortOrder, issues);
  if (issues.length > 0) {
    throw toAlertBadRequestError(issues);
  }
  return {
    page: pageValue as number,
    limit: limitValue as number,
    sortBy: source.sortBy ?? "createdAt",
    sortOrder: source.sortOrder === "asc" ? "asc" : "desc",
    severityIn:
      severityValues === undefined ? undefined : severityValues.map((item) => item.toUpperCase()),
    deviceId: source.deviceId,
    deviceName: source.deviceName,
    type: source.type,
    isResolved: source.isResolved === undefined ? undefined : toImplicitBoolean(source.isResolved),
    status: source.status,
    startTime: source.startTime,
    endTime: source.endTime,
  };
}

export function parseAlertCursorQuery(source: Record<string, string>): AlertCursorQuery {
  const issues: AlertIssue[] = [];
  const limitValue = source.limit === undefined ? 10 : toQueryNumber(source.limit);
  collectLimitIssues(limitValue, ALERT_CURSOR_LIMIT_MAX, issues);
  collectSortOrderIssues(source.sortOrder, issues);
  if (issues.length > 0) {
    throw toAlertBadRequestError(issues);
  }
  return {
    cursor: source.cursor,
    limit: limitValue as number,
    sortBy: source.sortBy ?? "createdAt",
    sortOrder: source.sortOrder === "asc" ? "asc" : "desc",
    severitySingle: source.severity,
    deviceId: source.deviceId,
    deviceName: source.deviceName,
    type: source.type,
    isResolvedFlag: source.isResolved,
    status: source.status,
    startTime: source.startTime,
    endTime: source.endTime,
  };
}
