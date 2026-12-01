export interface BaseResponse {
  success: boolean;
  statusCode: number;
  message: string;
  timestamp: string;
  path: string;
  requestId?: string;
}

export interface SuccessResponse<T = any> extends BaseResponse {
  success: true;
  data: T;
  meta?: ResponseMeta;
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    traceId: string;
    details?: ErrorDetails;
    stack?: string;
  };
}

export interface ResponseMeta {
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  filters?: Record<string, any>;
  sort?: {
    field: string;
    order: 'asc' | 'desc';
  };
}

export interface ErrorDetails {
  field?: string;
  code?: string;
  constraints?: Record<string, string>;
  children?: ErrorDetails[];
  value?: any;
}

export type ApiResponse<T = any> = SuccessResponse<T> | ErrorResponse;

export interface PaginatedResponse<T> extends SuccessResponse<T[]> {
  meta: Required<Pick<ResponseMeta, 'pagination'>>;
}

export interface BatchResponse<T = any> extends BaseResponse {
  success: true;
  data: T[];
  meta: {
    total: number;
    successful: number;
    failed: number;
    errors?: Array<{
      index: number;
      error: string;
      item?: any;
    }>;
  };
}