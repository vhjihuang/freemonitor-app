import { BusinessError } from "../errors";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;

const EMAIL_INVALID_MESSAGE = "请输入有效的邮箱";
const PASSWORD_TYPE_MESSAGE = "密码必须是字符串";
const PASSWORD_LENGTH_MESSAGE = "密码至少 6 位";
const PASSWORD_COMPLEXITY_MESSAGE = "密码必须包含大小写字母、数字和特殊字符";
const NAME_TYPE_MESSAGE = "姓名必须是字符串";
const NAME_EMPTY_MESSAGE = "请输入姓名";
const TOKEN_TYPE_MESSAGE = "令牌必须是字符串";

type AuthBodyRecord = Record<string, unknown>;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string";
}

function joinPropertyMessages(property: string, messages: string[]): string {
  return `${property}: ${messages.join(", ")}`;
}

function validateEmailProperty(body: AuthBodyRecord, key: string): string | null {
  const value = body[key];
  if (!isNonEmptyString(value) || !EMAIL_PATTERN.test(value.trim().toLowerCase())) {
    return joinPropertyMessages(key, [EMAIL_INVALID_MESSAGE]);
  }
  return null;
}

function validatePasswordProperty(body: AuthBodyRecord): string | null {
  const value = body.password;
  if (!isNonEmptyString(value)) {
    return joinPropertyMessages("password", [
      PASSWORD_COMPLEXITY_MESSAGE,
      PASSWORD_LENGTH_MESSAGE,
      PASSWORD_TYPE_MESSAGE,
    ]);
  }
  const messages: string[] = [];
  const trimmedPassword = value.trim();
  if (!PASSWORD_PATTERN.test(trimmedPassword)) {
    messages.push(PASSWORD_COMPLEXITY_MESSAGE);
  }
  if (trimmedPassword.length < 6) {
    messages.push(PASSWORD_LENGTH_MESSAGE);
  }
  if (messages.length === 0) {
    return null;
  }
  return joinPropertyMessages("password", messages);
}

function validateNameProperty(body: AuthBodyRecord): string | null {
  const value = body.name;
  if (!isNonEmptyString(value)) {
    return joinPropertyMessages("name", [NAME_EMPTY_MESSAGE, NAME_TYPE_MESSAGE]);
  }
  if (value.trim().length < 1) {
    return joinPropertyMessages("name", [NAME_EMPTY_MESSAGE]);
  }
  return null;
}

function validateTokenProperty(body: AuthBodyRecord): string | null {
  const value = body.token;
  if (!isNonEmptyString(value)) {
    return joinPropertyMessages("token", [TOKEN_TYPE_MESSAGE]);
  }
  return null;
}

function toBadRequest(propertyMessages: (string | null)[]): BusinessError {
  const combinedMessage = propertyMessages
    .filter((message) => message !== null)
    .join(", ");
  return new BusinessError("BAD_REQUEST", combinedMessage, 400);
}

export type LoginBody = {
  email: string;
  password: string;
};

export function parseLoginBody(payload: unknown): LoginBody {
  const body = (payload ?? {}) as AuthBodyRecord;
  const emailMessage = validateEmailProperty(body, "email");
  const passwordMessage = validatePasswordProperty(body);
  if (emailMessage !== null || passwordMessage !== null) {
    throw toBadRequest([emailMessage, passwordMessage]);
  }
  return {
    email: (body.email as string).trim().toLowerCase(),
    password: (body.password as string).trim(),
  };
}

export type RegisterBody = {
  email: string;
  password: string;
  name: string;
};

export function parseRegisterBody(payload: unknown): RegisterBody {
  const body = (payload ?? {}) as AuthBodyRecord;
  const emailMessage = validateEmailProperty(body, "email");
  const passwordMessage = validatePasswordProperty(body);
  const nameMessage = validateNameProperty(body);
  if (emailMessage !== null || passwordMessage !== null || nameMessage !== null) {
    throw toBadRequest([emailMessage, passwordMessage, nameMessage]);
  }
  return {
    email: (body.email as string).trim().toLowerCase(),
    password: (body.password as string).trim(),
    name: (body.name as string).trim(),
  };
}

export type ForgotPasswordBody = {
  email: string;
};

export function parseForgotPasswordBody(payload: unknown): ForgotPasswordBody {
  const body = (payload ?? {}) as AuthBodyRecord;
  const emailMessage = validateEmailProperty(body, "email");
  if (emailMessage !== null) {
    throw toBadRequest([emailMessage]);
  }
  return {
    email: (body.email as string).trim().toLowerCase(),
  };
}

export type ResetPasswordBody = {
  token: string;
  password: string;
};

export function parseResetPasswordBody(payload: unknown): ResetPasswordBody {
  const body = (payload ?? {}) as AuthBodyRecord;
  const tokenMessage = validateTokenProperty(body);
  const passwordMessage = validatePasswordProperty(body);
  if (tokenMessage !== null || passwordMessage !== null) {
    throw toBadRequest([tokenMessage, passwordMessage]);
  }
  return {
    token: body.token as string,
    password: (body.password as string).trim(),
  };
}
