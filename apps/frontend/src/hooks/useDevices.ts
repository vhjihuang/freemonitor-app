import { useQuery } from '@tanstack/react-query';
import { rpc, unwrap } from '@/lib/rpc';
import { Device } from '@freemonitor/types';

export const useDevices = (params?: {
  search?: string;
  status?: string;
  type?: string;
  page?: number;
  limit?: number;
}) => {
  const { data, error, isLoading, refetch } = useQuery<Device[], Error>({
    queryKey: ['devices', params],
    queryFn: () => unwrap<Device[]>(rpc.api.v1.devices.$get({ query: params })),
    staleTime: 5 * 60 * 1000,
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