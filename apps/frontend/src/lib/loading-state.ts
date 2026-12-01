export enum LoadingState {
  IDLE = 'IDLE',
  LOADING = 'LOADING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR'
}

export interface LoadingStatus<T = any> {
  state: LoadingState;
  data?: T;
  error?: string;
  progress?: number;
  message?: string;
}

export function createInitialLoadingStatus<T>(): LoadingStatus<T> {
  return {
    state: LoadingState.IDLE,
    data: undefined,
    error: undefined,
    progress: 0,
    message: '准备就绪'
  };
}

export function createLoadingStatus<T>(progress?: number, message?: string): LoadingStatus<T> {
  return {
    state: LoadingState.LOADING,
    data: undefined,
    error: undefined,
    progress: progress || 0,
    message: message || '正在加载...'
  };
}

export function createSuccessStatus<T>(data: T, message?: string): LoadingStatus<T> {
  return {
    state: LoadingState.SUCCESS,
    data,
    error: undefined,
    progress: 100,
    message: message || '加载成功'
  };
}

export function createErrorStatus<T>(error: string, message?: string): LoadingStatus<T> {
  return {
    state: LoadingState.ERROR,
    data: undefined,
    error,
    progress: 0,
    message: message || '加载失败'
  };
}

export function updateProgress<T>(status: LoadingStatus<T>, progress: number, message?: string): LoadingStatus<T> {
  return {
    ...status,
    progress,
    message: message || status.message
  };
}

const STATUS_MESSAGES: Record<LoadingState, string> = {
  [LoadingState.IDLE]: '准备就绪',
  [LoadingState.LOADING]: '正在加载...',
  [LoadingState.SUCCESS]: '加载成功',
  [LoadingState.ERROR]: '加载失败'
};

export function getUserFriendlyMessage(state: LoadingState, customMessage?: string): string {
  return customMessage || STATUS_MESSAGES[state] || '未知状态';
}

export function isLoading<T>(status: LoadingStatus<T>): boolean {
  return status.state === LoadingState.LOADING;
}

export function isSuccess<T>(status: LoadingStatus<T>): boolean {
  return status.state === LoadingState.SUCCESS;
}

export function isError<T>(status: LoadingStatus<T>): boolean {
  return status.state === LoadingState.ERROR;
}