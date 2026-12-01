import { 
  SuccessResponse, 
  ErrorResponse, 
  ApiResponse,
  PaginatedResponse,
  BatchResponse,
  ErrorDetails 
} from './response.types';

export interface ResponseOptions {
  statusCode?: number;
  message?: string;
  path?: string;
  requestId?: string;
  timestamp?: string;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface BatchMeta {
  total: number;
  successful: number;
  failed: number;
  errors?: Array<{
    index: number;
    error: string;
    item?: any;
  }>;
}

export function createSuccessResponse<T>(
  data: T,
  options: ResponseOptions = {}
): SuccessResponse<T> {
  return {
    success: true,
    statusCode: options.statusCode || 200,
    message: options.message || 'Success',
    data,
    timestamp: options.timestamp || new Date().toISOString(),
    path: options.path || '',
    requestId: options.requestId,
  };
}

export function createPaginatedResponse<T>(
  data: T[],
  pagination: PaginationInfo,
  options: ResponseOptions = {}
): PaginatedResponse<T> {
  return {
    success: true,
    statusCode: options.statusCode || 200,
    message: options.message || 'Success',
    data,
    timestamp: options.timestamp || new Date().toISOString(),
    path: options.path || '',
    requestId: options.requestId,
    meta: {
      pagination,
    },
  };
}

export function createBatchResponse<T>(
  data: T[],
  meta: BatchMeta,
  options: ResponseOptions = {}
): BatchResponse<T> {
  return {
    success: true,
    statusCode: options.statusCode || 200,
    message: options.message || 'Batch operation completed',
    data,
    timestamp: options.timestamp || new Date().toISOString(),
    path: options.path || '',
    requestId: options.requestId,
    meta,
  };
}

export function createErrorResponse(
  error: {
    message: string;
    errorCode: string;
    details?: ErrorDetails;
    stack?: string;
  },
  options: ResponseOptions = {}
): ErrorResponse {
  const traceId = options.requestId || generateTraceId();
  
  return {
    success: false,
    error: {
      code: error.errorCode,
      message: error.message,
      traceId,
      details: error.details,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    },
  };
}

function generateTraceId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

export function isSuccessResponse<T>(response: ApiResponse<T>): response is SuccessResponse<T> {
  return response.success === true;
}

export function isErrorResponse(response: ApiResponse<unknown>): response is ErrorResponse {
  return response.success === false;
}

export function isPaginatedResponse<T>(response: ApiResponse<T[]>): response is PaginatedResponse<T> {
  return isSuccessResponse(response) && 
         response.meta?.pagination !== undefined;
}

export function extractResponseData<T>(response: ApiResponse<T>): T | null {
  if (isSuccessResponse(response)) {
    return response.data;
  }
  return null;
}

export function extractErrorInfo(response: ApiResponse<unknown>): {
  message: string;
  code: string;
  traceId: string;
  details?: ErrorDetails;
} | null {
  if (isErrorResponse(response)) {
    return {
      message: response.error.message,
      code: response.error.code,
      traceId: response.error.traceId,
      details: response.error.details,
    };
  }
  return null;
}

export class ResponseTransformer {
  static transform<T>(
    data: T,
    options: ResponseOptions = {}
  ): SuccessResponse<T> {
    return createSuccessResponse(data, options);
  }

  static transformError(
    error: Error | string,
    errorCode: string = 'INTERNAL_ERROR',
    options: ResponseOptions = {}
  ): ErrorResponse {
    const message = typeof error === 'string' ? error : error.message;
    const stack = error instanceof Error ? error.stack : undefined;
    
    return createErrorResponse(
      { message, errorCode, stack },
      options
    );
  }

  static transformBatch<T, R>(
    items: T[],
    transformer: (item: T) => R,
    options: ResponseOptions = {}
  ): BatchResponse<R> {
    const results: R[] = [];
    const errors: BatchMeta['errors'] = [];
    
    items.forEach((item, index) => {
      try {
        const transformed = transformer(item);
        results.push(transformed);
      } catch (error) {
        errors.push({
          index,
          error: error instanceof Error ? error.message : String(error),
          item,
        });
      }
    });

    return createBatchResponse(results, {
      total: items.length,
      successful: results.length,
      failed: errors.length,
      errors: errors.length > 0 ? errors : undefined,
    }, options);
  }
}

export class ResponseValidator {
  static validate(response: any): response is ApiResponse<unknown> {
    if (!response || typeof response !== 'object') {
      return false;
    }

    if (typeof response.success !== 'boolean') return false;

    if (response.success === true) {
      const requiredFields = ['statusCode', 'message', 'timestamp'];
      const hasRequired = requiredFields.every(field => field in response);
      
      if (!hasRequired) return false;
      
      if (typeof response.statusCode !== 'number') return false;
      if (typeof response.message !== 'string') return false;
      if (typeof response.timestamp !== 'string') return false;
      if (response.path && typeof response.path !== 'string') return false;
      if (response.requestId && typeof response.requestId !== 'string') return false;
      
      return 'data' in response;
    } else {
      if (!response.error || typeof response.error !== 'object') return false;
      
      const requiredErrorFields = ['code', 'message', 'traceId'];
      const hasRequiredErrorFields = requiredErrorFields.every(field => field in response.error);
      
      if (!hasRequiredErrorFields) return false;
      
      if (typeof response.error.code !== 'string') return false;
      if (typeof response.error.message !== 'string') return false;
      if (typeof response.error.traceId !== 'string') return false;
      
      return true;
    }
  }

  static validateSuccess<T>(response: any): response is SuccessResponse<T> {
    return this.validate(response) && isSuccessResponse(response);
  }

  static validateError(response: any): response is ErrorResponse {
    return this.validate(response) && isErrorResponse(response);
  }

  static validateTimestamp(response: ApiResponse<unknown>, maxAgeHours: number = 24): boolean {
    try {
      if (response.success === false) {
        return true;
      }
      
      const timestamp = new Date(response.timestamp);
      const now = new Date();
      const diffHours = (now.getTime() - timestamp.getTime()) / (1000 * 60 * 60);
      return diffHours <= maxAgeHours;
    } catch {
      return false;
    }
  }
}

export const ApiResponseUtils = {
  success: createSuccessResponse,
  error: createErrorResponse,
  paginated: createPaginatedResponse,
  batch: createBatchResponse,
  isSuccess: isSuccessResponse,
  isError: isErrorResponse,
  isPaginated: isPaginatedResponse,
  extractData: extractResponseData,
  extractError: extractErrorInfo,
};