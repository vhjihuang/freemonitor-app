'use client';

import {
  Brush,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Device } from '@freemonitor/types';
import { ChartDataPoint, MetricKey } from './realtime-chart-config';

const METRIC_STROKE_COLORS: Record<MetricKey, string> = {
  cpu: '#8884d8',
  memory: '#82ca9d',
  disk: '#ffc658',
};

interface RealtimeChartPlotProps {
  chartData: ChartDataPoint[];
  metric: MetricKey;
  devices: Device[];
  selectedDeviceId: string;
  onDeviceChange: (deviceId: string) => void;
  onMetricChange: (metric: MetricKey) => void;
}

export function RealtimeChartPlot({
  chartData,
  metric,
  devices,
  selectedDeviceId,
  onDeviceChange,
  onMetricChange,
}: RealtimeChartPlotProps) {
  return (
    <div className="space-y-4">
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="timestamp"
              interval={Math.max(1, Math.floor(chartData.length / 10))}
            />
            <YAxis
              domain={[0, 100]}
              tickFormatter={(value) => `${value}%`}
            />
            <Tooltip
              formatter={(value) => [`${value}%`, metric.toUpperCase()]}
              labelFormatter={(label) => `时间: ${label}`}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey={metric}
              stroke={METRIC_STROKE_COLORS[metric]}
              activeDot={{ r: 8 }}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            {chartData.length > 50 && <Brush dataKey="timestamp" height={30} stroke="#8884d8" />}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="flex justify-center space-x-4">
        <Select value={selectedDeviceId || devices[0]?.id} onValueChange={onDeviceChange}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="选择设备" />
          </SelectTrigger>
          <SelectContent>
            {devices.map((device) => (
              <SelectItem key={device.id} value={device.id}>
                {device.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={metric} onValueChange={onMetricChange}>
          <SelectTrigger className="w-32">
            <SelectValue placeholder="选择指标" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="cpu">CPU使用率</SelectItem>
            <SelectItem value="memory">内存使用率</SelectItem>
            <SelectItem value="disk">磁盘使用率</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
