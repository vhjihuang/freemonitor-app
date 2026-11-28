export class DashboardStatsDto {
  onlineDevices!: number;
  offlineDevices!: number;
  totalDevices!: number;
  activeAlerts!: number;
  lastUpdated!: string;
}

export class DashboardStatsResponse {
  success!: boolean;
  data!: DashboardStatsDto;
  message!: string;
}

export class DashboardStatsErrorResponse {
  success!: boolean;
  message!: string;
  errorCode!: string;
}

export interface DeviceStatusTrendResponse {
  timeRange: '1h' | '6h' | '24h' | '7d' | '30d';
  startDate: string;
  endDate: string;
  data: Array<{ timestamp: string; online: number; offline: number; degraded: number; unknown: number; maintenance: number }>;
}