import { ApiResponse } from './response.types';

export interface ResponseHandlerOptions {
  throwOnError?: boolean;
  extractErrorDetails?: boolean;
}

export function processResponse<T>(
  response: any,
  options: ResponseHandlerOptions = {}
): T | null {
  const { throwOnError = false } = options;

  if (response && typeof response === 'object' && 'success' in response) {
    if (response.success === true) {
      return response.data;
    }
    else if (response.success === false) {
      if (throwOnError) {
        const errorMessage = response.message || '请求失败';
        const errorCode = response.errorCode || 'UNKNOWN_ERROR';
        const error = new Error(`[${errorCode}] ${errorMessage}`);
        (error as any).code = errorCode;
        (error as any).details = response.details;
        throw error;
      }
      return null;
    }
  }

  if (response && typeof response === 'object' && 'data' in response) {
    return response.data;
  }

  return response as T;
}

export function handleApiResponse<T>(
  response: ApiResponse<T>,
  options: ResponseHandlerOptions = {}
): T | null {
  return processResponse<T>(response, options);
}

export function smartHandleResponse<T>(
  response: any,
  options: ResponseHandlerOptions = {}
): T | null {
  return processResponse<T>(response, options);
}

export const ResponseHandler = {
  process: processResponse,
  handle: handleApiResponse,
  smart: smartHandleResponse
};