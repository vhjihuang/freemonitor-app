import { BusinessError } from "../errors";

export const ALERT_BAD_REQUEST_STATUS = 400;

export type AlertIssue = {
  property: string;
  messages: string[];
};

export function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function toAlertBadRequestError(issues: AlertIssue[]): BusinessError {
  const message = issues
    .map((issue) => `${issue.property}: ${issue.messages.join(", ")}`)
    .join(", ");
  return new BusinessError("BAD_REQUEST", message, ALERT_BAD_REQUEST_STATUS);
}

export function mustBeStringText(property: string): string {
  return `${property} must be a string`;
}

export function shouldNotBeEmptyText(property: string): string {
  return `${property} should not be empty`;
}

export function mustBeArrayText(property: string): string {
  return `${property} must be an array`;
}

export function eachValueMustBeStringText(property: string): string {
  return `each value in ${property} must be a string`;
}

export function mustBeIntegerText(property: string): string {
  return `${property} must be an integer number`;
}

export function mustNotBeLessText(property: string): string {
  return `${property} must not be less than 1`;
}

export function mustNotBeGreaterText(property: string, maxValue: number): string {
  return `${property} must not be greater than ${maxValue}`;
}

export function mustBeEnumText(property: string): string {
  return `${property} must be one of the following values: `;
}

export function pushUnknownKeyIssues(
  source: Record<string, unknown>,
  knownProperties: readonly string[],
  issues: AlertIssue[]
): void {
  const isKnownProperty = (key: string): boolean => knownProperties.includes(key);
  const unknownKeys = Object.keys(source).filter((key) => !isKnownProperty(key));
  for (const key of unknownKeys) {
    issues.push({ property: key, messages: [`property ${key} should not exist`] });
  }
}

export function toCoercibleString(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === "boolean") {
    return String(value);
  }
  return null;
}

export function toQueryNumber(value: string | undefined): number | null {
  if (value === undefined) {
    return null;
  }
  const parsedValue = Number(value);
  return Number.isNaN(parsedValue) ? null : parsedValue;
}
