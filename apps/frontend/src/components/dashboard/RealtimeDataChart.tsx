'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RefreshCw } from 'lucide-react';
import { useDevices } from '@/hooks/useDevices';
import { useMetrics } from '@/hooks/useMetrics';
import { useWebSocketContext } from '@/components/websocket/websocket-provider';
import { Metric } from '@freemonitor/types';
import { subHours, subDays, format } from 'date-fns';
import { RealtimeChartHeader } from './RealtimeChartHeader';
import { RealtimeChartPagination } from './RealtimeChartPagination';
import { RealtimeChartPlot } from './RealtimeChartPlot';
import {
  ChartDataPoint,
  LOCAL_DEVICE_ID,
  MAX_DATA_POINTS,
  MetricKey,
  TimeRangeValue,
} from './realtime-chart-config';

export function RealtimeDataChart() {
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(LOCAL_DEVICE_ID);
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('cpu');
  const [timeRange, setTimeRange] = useState<TimeRangeValue>('1h');
  const [page, setPage] = useState(1);
  const [limit] = useState(100);
  const [, setIsWsConnected] = useState(false);
  const [isMetricsStreaming, setIsMetricsStreaming] = useState(false);
  const [isMetricsLoading, setIsMetricsLoading] = useState(false);

  const { data: devices = [], isLoading: devicesLoading } = useDevices();
  const {
    isConnected: wsIsConnected,
    connect,
    subscribeToDevices,
    unsubscribeFromDevices,
    onMetrics,
    startMetrics,
    stopMetrics,
  } = useWebSocketContext();

  const subscribedRef = useRef(false);

  useEffect(() => {
    if (!wsIsConnected) {
      connect();
    }
  }, [wsIsConnected, connect]);

  useEffect(() => {
    if (isMetricsStreaming) {
      stopMetrics(selectedDeviceId).catch(console.error);
      setIsMetricsStreaming(false);
    }
    setChartData([]);
  }, [selectedDeviceId, stopMetrics]);

  useEffect(() => {
    if (wsIsConnected && selectedDeviceId === LOCAL_DEVICE_ID && !subscribedRef.current) {
      subscribeToDevices([LOCAL_DEVICE_ID]);
      subscribedRef.current = true;
    }

    return () => {
      if (subscribedRef.current) {
        unsubscribeFromDevices([LOCAL_DEVICE_ID]);
        subscribedRef.current = false;
      }
    };
  }, [wsIsConnected, selectedDeviceId, subscribeToDevices, unsubscribeFromDevices]);

  useEffect(() => {
    if (!wsIsConnected) {
      return;
    }

    const handleWsMetrics = (data: {
      deviceId: string;
      cpu?: number;
      memory?: number;
      disk?: number;
      networkIn?: number;
      networkOut?: number;
      timestamp: string;
    }) => {
      if (data.deviceId === selectedDeviceId || selectedDeviceId === LOCAL_DEVICE_ID) {
        const newDataPoint: ChartDataPoint = {
          timestamp: format(new Date(data.timestamp), 'HH:mm:ss'),
          cpu: data.cpu || 0,
          memory: data.memory || 0,
          disk: data.disk || 0,
          networkIn: data.networkIn,
          networkOut: data.networkOut,
          source: 'websocket',
        };

        setChartData(prev => {
          const newData = [...prev, newDataPoint];
          if (newData.length > MAX_DATA_POINTS) {
            return newData.slice(-MAX_DATA_POINTS);
          }
          return newData;
        });
        setIsWsConnected(true);
      }
    };

    const unsubscribe = onMetrics(handleWsMetrics);
    return unsubscribe;
  }, [wsIsConnected, selectedDeviceId, onMetrics]);

  const { startTime, endTime } = useMemo(() => {
    const now = new Date();
    let startTime: Date;

    switch (timeRange) {
      case '1h':
        startTime = subHours(now, 1);
        break;
      case '6h':
        startTime = subHours(now, 6);
        break;
      case '24h':
        startTime = subHours(now, 24);
        break;
      case '7d':
        startTime = subDays(now, 7);
        break;
      case '30d':
        startTime = subDays(now, 30);
        break;
      default:
        startTime = subHours(now, 24);
    }

    return {
      startTime: startTime.toISOString(),
      endTime: now.toISOString()
    };
  }, [timeRange]);

  const {
    data: metricsData,
    error: metricsError,
    isLoading: metricsLoading,
    refetch: refetchMetrics
  } = useMetrics({
    deviceId: selectedDeviceId || devices[0]?.id,
    startTime,
    endTime,
    sortBy: 'timestamp',
    sortOrder: 'asc',
    page,
    limit
  }, {
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    enabled: !devicesLoading && devices.length > 0,
  });

  useEffect(() => {
    if (metricsData?.data && chartData.length === 0) {
      const formattedData: ChartDataPoint[] = metricsData.data.map((metric: Metric) => ({
        timestamp: format(new Date(metric.timestamp), 'HH:mm'),
        cpu: metric.cpu,
        memory: metric.memory,
        disk: metric.disk,
        networkIn: metric.networkIn,
        networkOut: metric.networkOut,
        source: 'api'
      }));

      setChartData(formattedData);

      if (!selectedDeviceId && devices.length > 0) {
        setSelectedDeviceId(devices[0].id);
      }
    }
  }, [metricsData, selectedDeviceId, devices, chartData.length]);

  const handleRefresh = () => {
    refetchMetrics();
  };

  const toggleMetricsStreaming = async () => {
    if (!wsIsConnected) return;

    setIsMetricsLoading(true);
    try {
      if (isMetricsStreaming) {
        const success = await stopMetrics(selectedDeviceId);
        if (success) {
          setIsMetricsStreaming(false);
        }
      } else {
        const success = await startMetrics(selectedDeviceId);
        if (success) {
          setIsMetricsStreaming(true);
        }
      }
    } catch (error) {
      console.error('切换指标推送失败:', error);
    } finally {
      setIsMetricsLoading(false);
    }
  };

  const loading = (devicesLoading || metricsLoading) && chartData.length === 0;
  const error = metricsError ? '获取数据失败，请稍后重试' : null;
  const isRefreshing = metricsLoading && chartData.length > 0;
  const isStreamingDisabled = !wsIsConnected || isMetricsLoading;

  const renderHeader = (withTimeRange: boolean, withRefresh: boolean) => (
    <RealtimeChartHeader
      timeRange={withTimeRange ? timeRange : undefined}
      onTimeRangeChange={withTimeRange ? setTimeRange : undefined}
      isStreaming={isMetricsStreaming}
      isStreamingBusy={isMetricsLoading}
      isStreamingDisabled={isStreamingDisabled}
      isRefreshing={isRefreshing}
      onToggleStream={toggleMetricsStreaming}
      onRefresh={withRefresh ? handleRefresh : undefined}
    />
  );

  if (devicesLoading) {
    return (
      <Card>
        {renderHeader(false, false)}
        <CardContent>
          <div className="h-80 flex items-center justify-center">
            <div>加载中...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        {renderHeader(false, true)}
        <CardContent>
          <div className="h-80 flex flex-col items-center justify-center space-y-4">
            <div className="text-red-500">{error}</div>
            <Button onClick={handleRefresh} disabled={isRefreshing}>
              {isRefreshing ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  刷新中...
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  重试
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (devices.length === 0) {
    return (
      <Card>
        {renderHeader(false, false)}
        <CardContent>
          <div className="h-80 flex items-center justify-center">
            <div className="text-muted-foreground">暂无设备数据</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      {renderHeader(true, true)}
      <CardContent>
        {loading ? (
          <div className="h-80 flex items-center justify-center">
            <div>加载数据中...</div>
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-80 flex items-center justify-center">
            <div className="text-muted-foreground">暂无数据</div>
          </div>
        ) : (
          <div className="space-y-4">
            <RealtimeChartPlot
              chartData={chartData}
              metric={selectedMetric}
              devices={devices}
              selectedDeviceId={selectedDeviceId}
              onDeviceChange={setSelectedDeviceId}
              onMetricChange={setSelectedMetric}
            />

            {metricsData && metricsData.total > limit && (
              <RealtimeChartPagination
                page={page}
                total={metricsData.total}
                limit={limit}
                onPageChange={setPage}
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
