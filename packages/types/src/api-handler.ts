import { processResponse, ResponseHandlerOptions } from './response.handler';

export interface ApiCallOptions<T> extends ResponseHandlerOptions {
  defaultValue?: T;
  throwOnError?: boolean;
}

export async function handleApiCall<T>(
  apiCall: () => Promise<any>,
  options: ApiCallOptions<T> = {}
): Promise<T> {
  try {
    const response = await apiCall();
    const data = processResponse<T>(response, options);
    
    if (data === null && 'defaultValue' in options) {
      return options.defaultValue as T;
    }
    
    if (data === null && options.throwOnError) {
      throw new Error('请求失败');
    }
    
    return data as T;
  } catch (error) {
    if (options.throwOnError && error instanceof Error) {
      throw error;
    }
    
    throw new Error('API调用失败');
  }
}

export function createApiHandler<T>(defaultOptions: ApiCallOptions<T> = {}) {
  return async (
    apiCall: () => Promise<any>,
    options: ApiCallOptions<T> = {}
  ): Promise<T> => {
    const mergedOptions = { ...defaultOptions, ...options };
    return handleApiCall<T>(apiCall, mergedOptions);
  };
}

export const ApiHandlers = {
  array: createApiHandler<any[]>({ defaultValue: [] }),
  
  object: createApiHandler<any>({ throwOnError: true }),
  
  void: createApiHandler<void>(),
  
  generic: handleApiCall,
};