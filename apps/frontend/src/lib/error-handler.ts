export enum ErrorType {
  AUTH = 'AUTH',
  NETWORK = 'NETWORK',
  VALIDATION = 'VALIDATION',
  SERVER = 'SERVER',
  UNKNOWN = 'UNKNOWN'
}

export interface StandardizedError {
  type: ErrorType;
  message: string;
  userMessage: string;
  code?: string;
  details?: any;
}

const ERROR_MESSAGE_MAP: Record<string, string> = {
  'Invalid credentials': '邮箱或密码错误',
  'User not found': '用户不存在',
  'Email already exists': '邮箱已被注册',
  'Invalid token': '令牌无效',
  'Token expired': '令牌已过期',
  'Access denied': '访问被拒绝',
  'Network Error': '网络连接失败，请检查网络设置',
  'Request failed with status code 401': '认证失败，请重新登录',
  'Request failed with status code 403': '权限不足，无法执行此操作',
  'Request failed with status code 404': '请求的资源不存在',
  'Request failed with status code 500': '服务器内部错误，请稍后重试',
};

export function standardizeError(error: any): StandardizedError {
  if (error && typeof error === 'object' && 'type' in error && 'userMessage' in error) {
    return error as StandardizedError;
  }

  if (error instanceof Error) {
    const message = error.message;
    
    let userMessage = message;
    for (const [key, value] of Object.entries(ERROR_MESSAGE_MAP)) {
      if (message.includes(key)) {
        userMessage = value;
        break;
      }
    }
    
    let type = ErrorType.UNKNOWN;
    if (message.includes('Invalid credentials') || message.includes('User not found') || message.includes('Invalid token')) {
      type = ErrorType.AUTH;
    } else if (message.includes('Network Error')) {
      type = ErrorType.NETWORK;
    } else if (message.includes('Request failed with status code 4')) {
      type = ErrorType.VALIDATION;
    } else if (message.includes('Request failed with status code 5')) {
      type = ErrorType.SERVER;
    }
    
    return {
      type,
      message,
      userMessage,
      code: (error as any).code,
      details: (error as any).details,
    };
  }
  
  if (typeof error === 'string') {
    let userMessage = error;
    for (const [key, value] of Object.entries(ERROR_MESSAGE_MAP)) {
      if (error.includes(key)) {
        userMessage = value;
        break;
      }
    }
    
    return {
      type: ErrorType.UNKNOWN,
      message: error,
      userMessage,
    };
  }
  
  const message = JSON.stringify(error);
  return {
    type: ErrorType.UNKNOWN,
    message,
    userMessage: '发生未知错误',
  };
}

export function formatUserErrorMessage(error: any): string {
  const standardizedError = standardizeError(error);
  return standardizedError.userMessage;
}

export function formatLogErrorMessage(error: any): string {
  const standardizedError = standardizeError(error);
  return `[${standardizedError.type}] ${standardizedError.message}`;
}

export function createAuthError(message: string, userMessage?: string): StandardizedError {
  return {
    type: ErrorType.AUTH,
    message,
    userMessage: userMessage || message,
  };
}

export function createNetworkError(message: string, userMessage?: string): StandardizedError {
  return {
    type: ErrorType.NETWORK,
    message,
    userMessage: userMessage || '网络连接失败，请检查网络设置',
  };
}

export function createValidationError(message: string, userMessage?: string): StandardizedError {
  return {
    type: ErrorType.VALIDATION,
    message,
    userMessage: userMessage || message,
  };
}

export function createServerError(message: string, userMessage?: string): StandardizedError {
  return {
    type: ErrorType.SERVER,
    message,
    userMessage: userMessage || '服务器内部错误，请稍后重试',
  };
}