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
        return 'bg-red-100 dark:bg-red-900/50 border-red-300 dark:border-red-800 text-red-800 dark:text-red-200';
      case 'warning':
        return 'bg-yellow-100 dark:bg-yellow-900/50 border-yellow-300 dark:border-yellow-800 text-yellow-800 dark:text-yellow-200';
      case 'info':
        return 'bg-blue-100 dark:bg-blue-900/50 border-blue-300 dark:border-blue-800 text-blue-800 dark:text-blue-200';
      default:
        return 'bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200';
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
      <div className={`p-4 border rounded-lg bg-gray-50 dark:bg-gray-800 ${className}`}>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-700 dark:text-gray-200">告警通知</h3>
          <span className="text-sm text-red-500 dark:text-red-400">离线</span>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">WebSocket 未连接，无法获取实时告警</p>
      </div>
    );
  }

  return (
    <div className={`border rounded-lg bg-white dark:bg-gray-800 shadow-sm ${className}`}>
      <div 
        className="p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        onClick={() => setShowAlerts(!showAlerts)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <h3 className="font-semibold text-gray-700 dark:text-gray-200">实时告警</h3>
            {unacknowledgedAlerts.length > 0 && (
              <span className="bg-red-500 text-white text-xs rounded-full px-2 py-1">
                {unacknowledgedAlerts.length}
              </span>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-green-500 dark:text-green-400">实时</span>
            <span className={`transform transition-transform ${showAlerts ? 'rotate-180' : ''}`}>
              ▼
            </span>
          </div>
        </div>
      </div>

      {showAlerts && (
        <div className="border-t">
          {alerts.length === 0 ? (
            <div className="p-4 text-center text-gray-500">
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
                          className="ml-2 px-2 py-1 text-xs bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors"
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
                  className="w-full py-1 text-xs text-gray-500 hover:text-gray-700 transition-colors"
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