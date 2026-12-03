'use client';

import React, { useState, useEffect } from 'react';
import { useWebSocketContext } from './websocket-provider';

interface AlertNotification {
  id: string;
  deviceId: string;
  deviceName?: string;
  alertType: 'critical' | 'warning' | 'info';
  message: string;
  timestamp: string;
  acknowledged?: boolean;
}

interface AlertNotificationsProps {
  maxAlerts?: number;
  className?: string;
}

export const AlertNotifications: React.FC<AlertNotificationsProps> = ({ 
  maxAlerts = 5, 
  className = '' 
}) => {
  const {
    isConnected,
    connect,
    disconnect,
    onAlert,
  } = useWebSocketContext();
  const [alerts, setAlerts] = useState<AlertNotification[]>([]);
  const [showAlerts, setShowAlerts] = useState(false);

  useEffect(() => {
    console.log('AlertNotifications: 建立连接');
    connect();

    return () => {
      console.log('AlertNotifications: 断开连接');
      disconnect();
    };
  }, [connect, disconnect]);

  useEffect(() => {
    if (!isConnected) return;

    const handleAlert = (data: { alertId: string; deviceId: string; message: string; severity: 'low' | 'medium' | 'high' | 'critical'; timestamp: string; resolved?: boolean }) => {
      const alertType = data.severity === 'critical' || data.severity === 'high' ? 'critical' : data.severity === 'medium' ? 'warning' : 'info';
      
      const newAlert: AlertNotification = {
        id: data.alertId,
        deviceId: data.deviceId,
        alertType,
        message: data.message,
        timestamp: data.timestamp,
        acknowledged: data.resolved,
      };

      setAlerts(prev => {
        const newAlerts = [newAlert, ...prev];
        return newAlerts.slice(0, maxAlerts);
      });
    };

    const unsubscribe = onAlert(handleAlert);

    return unsubscribe;
  }, [isConnected, onAlert, maxAlerts]);

  const acknowledgeAlert = (alertId: string) => {
    setAlerts(prev => 
      prev.map(alert => 
        alert.id === alertId ? { ...alert, acknowledged: true } : alert
      )
    );
  };

  const clearAllAlerts = () => {
    setAlerts([]);
  };

  const getAlertColor = (type: 'critical' | 'warning' | 'info') => {
    switch (type) {
      case 'critical':
        return 'bg-danger/10 border-danger/30 text-danger-badge';
      case 'warning':
        return 'bg-warning/10 border-warning/30 text-warning-foreground';
      case 'info':
        return 'bg-info/10 border-info/30 text-info';
      default:
        return 'bg-muted border-border text-muted-foreground';
    }
  };

  const getAlertIcon = (type: 'critical' | 'warning' | 'info') => {
    switch (type) {
      case 'critical':
        return '🔴';
      case 'warning':
        return '🟡';
      case 'info':
        return '🔵';
      default:
        return '⚪';
    }
  };

  const unacknowledgedAlerts = alerts.filter(alert => !alert.acknowledged);

  if (!isConnected) {
    return (
      <div className={`p-4 border rounded-lg bg-muted ${className}`}>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground">告警通知</h3>
          <span className="text-sm text-danger">离线</span>
        </div>
        <p className="text-sm text-muted-foreground mt-2">WebSocket 未连接，无法获取实时告警</p>
      </div>
    );
  }

  return (
    <div className={`border rounded-lg bg-card shadow-sm ${className}`}>
      <div 
        className="p-4 cursor-pointer hover:bg-muted transition-colors"
        onClick={() => setShowAlerts(!showAlerts)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <h3 className="font-semibold text-foreground">实时告警</h3>
            {unacknowledgedAlerts.length > 0 && (
              <span className="bg-danger text-white text-xs rounded-full px-2 py-1">
                {unacknowledgedAlerts.length}
              </span>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-success">实时</span>
            <span className={`transform transition-transform ${showAlerts ? 'rotate-180' : ''}`}>
              ▼
            </span>
          </div>
        </div>
      </div>

      {showAlerts && (
        <div className="border-t">
          {alerts.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">
              暂无告警信息
            </div>
          ) : (
            <>
              <div className="max-h-64 overflow-y-auto">
                {alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`p-3 border-b last:border-b-0 ${getAlertColor(alert.alertType)} ${
                      alert.acknowledged ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <span>{getAlertIcon(alert.alertType)}</span>
                          <span className="font-medium text-sm">{alert.deviceName}</span>
                          <span className="text-xs opacity-75">
                            {new Date(alert.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-sm">{alert.message}</p>
                      </div>
                      {!alert.acknowledged && (
                        <button
                          onClick={() => acknowledgeAlert(alert.id)}
                          className="ml-2 px-2 py-1 text-xs bg-background border border-border rounded hover:bg-muted transition-colors"
                        >
                          确认
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-2 border-t">
                <button
                  onClick={clearAllAlerts}
                  className="w-full py-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  清空所有告警
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};