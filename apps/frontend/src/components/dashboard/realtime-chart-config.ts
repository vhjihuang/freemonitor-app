export type TimeRangeValue = '1h' | '6h' | '24h' | '7d' | '30d';

export type MetricKey = 'cpu' | 'memory' | 'disk';

export interface ChartDataPoint {
  timestamp: string;
  cpu: number;
  memory: number;
  disk: number;
  networkIn?: number;
  networkOut?: number;
  source: 'api' | 'websocket';
}

export interface TimeRangeOption {
  value: TimeRangeValue;
  label: string;
  interval: number;
}

export const TIME_RANGE_OPTIONS: TimeRangeOption[] = [
  { value: '1h', label: '最近1小时', interval: 1 },
  { value: '6h', label: '最近6小时', interval: 5 },
  { value: '24h', label: '最近24小时', interval: 30 },
  { value: '7d', label: '最近7天', interval: 60 },
  { value: '30d', label: '最近30天', interval: 1440 },
];

export const MAX_DATA_POINTS = 100;

export const LOCAL_DEVICE_ID = 'local-dev-machine';

export const METRIC_STROKE_COLORS: Record<MetricKey, string> = {
  cpu: '#8884d8',
  memory: '#82ca9d',
  disk: '#ffc658',
};
