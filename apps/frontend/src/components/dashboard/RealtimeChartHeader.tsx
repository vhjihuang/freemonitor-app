'use client';

import { CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Pause, Play, RefreshCw } from 'lucide-react';
import { TIME_RANGE_OPTIONS, TimeRangeValue } from './realtime-chart-config';

interface RealtimeChartHeaderProps {
  timeRange?: TimeRangeValue;
  onTimeRangeChange?: (value: TimeRangeValue) => void;
  isStreaming: boolean;
  isStreamingBusy: boolean;
  isStreamingDisabled: boolean;
  isRefreshing: boolean;
  onToggleStream: () => void;
  onRefresh?: () => void;
}

export function RealtimeChartHeader({
  timeRange,
  onTimeRangeChange,
  isStreaming,
  isStreamingBusy,
  isStreamingDisabled,
  isRefreshing,
  onToggleStream,
  onRefresh,
}: RealtimeChartHeaderProps) {
  return (
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle>实时数据图表</CardTitle>
      <div className="flex space-x-2">
        {timeRange && onTimeRangeChange && (
          <Select value={timeRange} onValueChange={onTimeRangeChange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIME_RANGE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button
          variant={isStreaming ? 'default' : 'outline'}
          size="sm"
          onClick={onToggleStream}
          disabled={isStreamingDisabled}
          aria-label={isStreaming ? '停止实时指标推送' : '启动实时指标推送'}
        >
          {isStreamingBusy ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : isStreaming ? (
            <>
              <Pause className="h-4 w-4 mr-1" />
              关闭推送
            </>
          ) : (
            <>
              <Play className="h-4 w-4 mr-1" />
              开启推送
            </>
          )}
        </Button>
        {onRefresh ? (
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="刷新数据"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled aria-label="刷新数据">
            <RefreshCw className="h-4 w-4" />
          </Button>
        )}
      </div>
    </CardHeader>
  );
}
