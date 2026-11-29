// src/hooks/useAlerts.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { rpc, unwrap } from '@/lib/rpc';
import { Alert, AlertQueryDto } from '@freemonitor/types';
import { useToastContext } from '@/components/providers/toast-provider';

export interface AlertStats {
  severity: string;
  _count: { id: number };
}

export interface AlertListResponse {
  data: Alert[];
  total: number;
  page: number;
  limit: number;
  stats?: AlertStats[];
}

/**
 * 获取告警列表的自定义hooks
 * 提供告警数据获取功能，包括加载状态、错误处理和数据缓存
 */
export const useAlerts = (params?: AlertQueryDto) => {
  const { page = 1, limit = 10, severity, status, deviceName, sortBy, sortOrder } = params || {};
  const { data, error, isLoading, refetch } = useQuery<AlertListResponse, Error>({
    queryKey: ['alerts', page, limit, severity, status, deviceName, sortBy, sortOrder],
    queryFn: () =>
      unwrap<AlertListResponse>(rpc.api.v1.devices.alerts.list.$get({ query: params as Record<string, string> })),
    staleTime: 5 * 60 * 1000,
    retry: 3, // 添加重试机制
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // 指数退避
  });

  return {
    data,
    error,
    isLoading,
    refetch,
  };
};

/**
 * 获取最近告警的自定义hooks
 */
export const useRecentAlerts = (limit: number = 10) => {
  const { data, error, isLoading, refetch } = useQuery<AlertListResponse, Error>({
    queryKey: ['recent-alerts', limit],
    queryFn: () =>
      unwrap<AlertListResponse>(
        rpc.api.v1.devices.alerts.recent.$get({ query: { limit: String(limit) } })
      ),
    staleTime: 5 * 60 * 1000,
  });

  return {
    data: data?.data, // 返回实际的告警数组
    error,
    isLoading,
    refetch,
  };
};

/**
 * 确认告警的自定义hooks
 */
export const useAcknowledgeAlert = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToastContext();

  const mutation = useMutation({
    mutationFn: ({ alertId, comment }: { alertId: string; comment: string }) => {
      const ackInput = { param: { alertId }, json: { alertId, comment } };
      return unwrap<Alert>(
        rpc.api.v1.devices.alerts[':alertId'].acknowledge.$post(ackInput)
      );
    },
    onSuccess: () => {
      // 失效相关的查询以触发重新获取
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      addToast({
        title: '告警确认成功',
        description: '告警已成功确认',
        variant: 'success',
      });
    },
    onError: (error: any) => {
      addToast({
        title: '告警确认失败',
        description: error.message || '确认告警时发生未知错误',
        variant: 'error',
      });
    },
  });

  return mutation;
};

/**
 * 批量确认告警的自定义hooks
 */
export const useBulkAcknowledgeAlerts = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToastContext();

  const mutation = useMutation({
    mutationFn: ({ alertIds, comment }: { alertIds: string[]; comment: string }) =>
      unwrap<Alert[]>(
        rpc.api.v1.devices.alerts.acknowledge.bulk.$post({ json: { alertIds, comment } })
      ),
    onSuccess: (data) => {
      // 失效相关的查询以触发重新获取
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      addToast({
        title: '告警批量确认成功',
        description: `成功确认 ${data.length} 个告警`,
        variant: 'success',
      });
    },
    onError: (error: any) => {
      addToast({
        title: '告警批量确认失败',
        description: error.message || '批量确认告警时发生未知错误',
        variant: 'error',
      });
    },
  });

  return mutation;
};

/**
 * 解决告警的自定义hooks
 */
export const useResolveAlert = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToastContext();

  const mutation = useMutation({
    mutationFn: ({ alertId, solutionType, comment }: { alertId: string; solutionType: string; comment: string }) => {
      const resolveInput = { param: { alertId }, json: { alertId, solutionType, comment } };
      return unwrap<Alert>(
        rpc.api.v1.devices.alerts[':alertId'].resolve.$post(resolveInput)
      );
    },
    onSuccess: () => {
      // 失效相关的查询以触发重新获取
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      addToast({
        title: '告警解决成功',
        description: '告警已成功解决',
        variant: 'success',
      });
    },
    onError: (error: any) => {
      addToast({
        title: '告警解决失败',
        description: error.message || '解决告警时发生未知错误',
        variant: 'error',
      });
    },
  });

  return mutation;
};

/**
 * 批量解决告警的自定义hooks
 */
export const useBulkResolveAlerts = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToastContext();

  const mutation = useMutation({
    mutationFn: ({ alertIds, solutionType, comment }: { alertIds: string[]; solutionType: string; comment: string }) =>
      unwrap<Alert[]>(
        rpc.api.v1.devices.alerts.resolve.bulk.$post({ json: { alertIds, solutionType, comment } })
      ),
    onSuccess: (data) => {
      // 失效相关的查询以触发重新获取
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      addToast({
        title: '告警批量解决成功',
        description: `成功解决 ${data.length} 个告警`,
        variant: 'success',
      });
    },
    onError: (error: any) => {
      addToast({
        title: '告警批量解决失败',
        description: error.message || '批量解决告警时发生未知错误',
        variant: 'error',
      });
    },
  });

  return mutation;
};