// WebSocket 配置接口
export interface WebSocketConfig {
  token: string;
  deviceId?: string;
  onConnect?: () => void;
  onDisconnect?: (reason: string) => void;
  onError?: (error: Error | unknown) => void;
  onMetricsUpdate?: (data: DeviceMetricsUpdate) => void;
  onAlertNotification?: (data: AlertNotification) => void;
}

// 设备指标更新事件
export interface DeviceMetricsUpdate {
  deviceId: string;
  metrics: {
    cpu?: number;
    memory?: number;
    disk?: number;
    network?: {
      in: number;
      out: number;
    };
  };
  timestamp: string;
}

// 告警通知事件
export interface AlertNotification {
  alertId: string;
  deviceId: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: string;
  resolved?: boolean;
}

// 连接统计信息
export interface ConnectionStats {
  connected: boolean;
  id?: string;
}
