import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { rpc, unwrap } from '@/lib/rpc';
import { DashboardStats } from '@freemonitor/types';
import { dashboardCache } from '@/lib/dashboardCache';

export const useDashboardStats = (options?: {
  staleTime?: number;
  refetchInterval?: number;
  refetchOnWindowFocus?: boolean;
  refetchOnReconnect?: boolean;
  enabled?: boolean;
}) => {
  const { data, error, isLoading, isFetching, refetch } = useQuery<DashboardStats, Error>({
    queryKey: ['dashboard-stats'],
    queryFn: () => unwrap<DashboardStats>(rpc.api.v1.dashboard.stats.$get()),
    staleTime: options?.staleTime ?? 30 * 1000,
    refetchInterval: options?.refetchInterval,
    refetchOnWindowFocus: options?.refetchOnWindowFocus ?? false,
    refetchOnReconnect: options?.refetchOnReconnect ?? false,
    enabled: options?.enabled ?? true,
    retry: 3,
    retryDelay: (attemptIndex: number) => Math.min(1000 * 2 ** attemptIndex, 30000),
    networkMode: 'online',
  });

  useEffect(() => {
    if (error) {
      console.error('获取仪表盘统计数据失败:', error);
    }
  }, [error]);

  useEffect(() => {
    const handleDeviceStatusChange = () => {
      console.log('检测到设备状态变更，刷新仪表盘统计数据');
      dashboardCache.clearByUrl("dashboard/stats");
      refetch();
    };

    const handleAlertStatusChange = () => {
      console.log('检测到告警状态变更，刷新仪表盘统计数据');
      dashboardCache.clearByUrl("dashboard/stats");
      refetch();
    };

    const handleDeviceUpdate = () => {
      console.log('检测到设备更新，刷新仪表盘统计数据');
      dashboardCache.clearByUrl("dashboard/stats");
      refetch();
    };

    window.addEventListener('device-status-changed', handleDeviceStatusChange);
    window.addEventListener('alert-status-changed', handleAlertStatusChange);
    window.addEventListener('device-updated', handleDeviceUpdate);

    return () => {
      window.removeEventListener('device-status-changed', handleDeviceStatusChange);
      window.removeEventListener('alert-status-changed', handleAlertStatusChange);
      window.removeEventListener('device-updated', handleDeviceUpdate);
    };
  }, [refetch]);

  return {
    data,
    error,
    isLoading,
    isFetching,
    refetch,
  };
};