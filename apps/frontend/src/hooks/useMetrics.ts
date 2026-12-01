import { useQuery } from '@tanstack/react-query';
import { rpc, unwrap } from '@/lib/rpc';
import { Metric } from '@freemonitor/types';

export const useMetrics = (
  params?: {
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    deviceId?: string;
    startTime?: string;
    endTime?: string;
  },
  options?: {
    staleTime?: number;
    refetchInterval?: number;
    refetchOnWindowFocus?: boolean;
    refetchOnReconnect?: boolean;
    enabled?: boolean;
  }
) => {
  const { data, error, isLoading, refetch } = useQuery<{
    data: Metric[];
    total: number;
    page: number;
    limit: number;
  }, Error>({
    queryKey: ['metrics', params],
    queryFn: () =>
      unwrap<{ data: Metric[]; total: number; page: number; limit: number }>(
        rpc.api.v1.devices.metrics.list.$get({ query: params })
      ),
    staleTime: options?.staleTime ?? 5 * 60 * 1000,
    refetchInterval: options?.refetchInterval,
    refetchOnWindowFocus: options?.refetchOnWindowFocus ?? false,
    refetchOnReconnect: options?.refetchOnReconnect ?? false,
    enabled: options?.enabled ?? true,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  return {
    data,
    error,
    isLoading,
    refetch,
  };
};