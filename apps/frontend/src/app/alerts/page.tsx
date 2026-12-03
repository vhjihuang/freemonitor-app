'use client';

import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Role } from '@freemonitor/types';
import { useAlerts } from '@/hooks/useAlerts';
import { Alert } from '@freemonitor/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertFiltersCard } from '@/components/alerts/AlertFiltersCard';
import { AlertListPagination } from '@/components/alerts/AlertListPagination';
import { AlertStatsCards } from '@/components/alerts/AlertStatsCards';
import { AlertTable } from '@/components/alerts/AlertTable';
import { AcknowledgeAlertDialog } from '@/components/alerts/AcknowledgeAlertDialog';
import { ResolveAlertDialog } from '@/components/alerts/ResolveAlertDialog';
import { useBulkAcknowledgeAlerts, useBulkResolveAlerts } from '@/hooks/useAlerts';

export default function AlertsPage() {
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [severity, setSeverity] = useState<string>('all');
  const [status, setStatus] = useState<string>('all');
  const [deviceName, setDeviceName] = useState<string>('');
  const [selectedAlerts, setSelectedAlerts] = useState<string[]>([]);
  const [alertToAcknowledge, setAlertToAcknowledge] = useState<Alert | null>(null);
  const [alertToResolve, setAlertToResolve] = useState<Alert | null>(null);

  const { data, isLoading, error, refetch } = useAlerts({
    page,
    limit,
    severity: severity !== 'all' ? severity : undefined,
    status: status !== 'all' ? status : undefined,
    deviceName: deviceName || undefined,
  });

  useEffect(() => {
    const interval = setInterval(() => {
      refetch();
    }, 30000);

    return () => clearInterval(interval);
  }, [refetch]);

  const { mutate: bulkAcknowledge } = useBulkAcknowledgeAlerts();
  const { mutate: bulkResolve } = useBulkResolveAlerts();

  const alerts = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / limit);

  const handleSelectAll = () => {
    if (selectedAlerts.length === alerts.length) {
      setSelectedAlerts([]);
    } else {
      setSelectedAlerts(alerts.map(alert => alert.id));
    }
  };

  const handleSelectOne = (alertId: string) => {
    if (selectedAlerts.includes(alertId)) {
      setSelectedAlerts(selectedAlerts.filter(id => id !== alertId));
    } else {
      setSelectedAlerts([...selectedAlerts, alertId]);
    }
  };

  const clearSelection = () => {
    setSelectedAlerts([]);
  };

  const handleRefresh = () => {
    refetch();
    clearSelection();
  };

  const handleSeverityChange = (value: string) => {
    setSeverity(value);
    setPage(1);
  };

  const handleStatusChange = (value: string) => {
    setStatus(value);
    setPage(1);
  };

  const handleDeviceNameChange = (value: string) => {
    setDeviceName(value);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSeverity('all');
    setStatus('all');
    setDeviceName('');
    setPage(1);
  };

  const handleBulkAcknowledge = () => {
    if (selectedAlerts.length > 0) {
      bulkAcknowledge(
        { alertIds: selectedAlerts, comment: '批量确认' },
        {
          onSuccess: () => {
            clearSelection();
            refetch();
          },
        }
      );
    }
  };

  const handleBulkResolve = () => {
    if (selectedAlerts.length > 0) {
      bulkResolve(
        { alertIds: selectedAlerts, solutionType: 'MANUAL', comment: '批量解决' },
        {
          onSuccess: () => {
            clearSelection();
            refetch();
          },
        }
      );
    }
  };

  useEffect(() => {
    clearSelection();
  }, [data]);

  return (
    <DashboardLayout
      currentPath="/alerts"
      roles={[Role.USER, Role.ADMIN, Role.OPERATOR]}
    >
      <div className="space-y-4 md:space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold leading-8 tracking-tight">告警管理</h1>
            <p className="text-sm leading-5 text-muted-foreground">
              查看和管理设备告警
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={handleRefresh} variant="outline">
              刷新
            </Button>
          </div>
        </div>

        <AlertFiltersCard
          severity={severity}
          status={status}
          deviceName={deviceName}
          onSeverityChange={handleSeverityChange}
          onStatusChange={handleStatusChange}
          onDeviceNameChange={handleDeviceNameChange}
          onReset={handleResetFilters}
        />

        <AlertStatsCards stats={data?.stats} />

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <CardTitle>告警列表</CardTitle>
              <div className="flex items-center gap-2">
                {selectedAlerts.length > 0 && (
                  <>
                    <span className="text-sm text-muted-foreground">
                      已选择 {selectedAlerts.length} 项
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleBulkAcknowledge}
                      disabled={selectedAlerts.length === 0}
                    >
                      批量确认告警
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleBulkResolve}
                      disabled={selectedAlerts.length === 0}
                    >
                      批量解决告警
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearSelection}
                    >
                      清除选择
                    </Button>
                  </>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex h-32 items-center justify-center">
                <p>加载中...</p>
              </div>
            ) : error ? (
              <div className="flex h-32 items-center justify-center">
                <p className="text-red-500">加载失败: {error.message}</p>
              </div>
            ) : alerts.length === 0 ? (
              <div className="flex h-32 items-center justify-center">
                <p className="text-muted-foreground">暂无告警数据</p>
              </div>
            ) : (
              <>
                <AlertTable
                  alerts={alerts}
                  selectedAlertIds={selectedAlerts}
                  onToggleAll={handleSelectAll}
                  onToggleOne={handleSelectOne}
                  onAcknowledge={setAlertToAcknowledge}
                  onResolve={setAlertToResolve}
                />

                <AlertListPagination
                  page={page}
                  total={total}
                  totalPages={totalPages}
                  onPageChange={setPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {alertToAcknowledge && (
        <AcknowledgeAlertDialog
          alert={alertToAcknowledge}
          open={!!alertToAcknowledge}
          onOpenChange={(open) => {
            if (!open) setAlertToAcknowledge(null);
          }}
          onSuccess={() => {
            setAlertToAcknowledge(null);
            refetch();
          }}
        />
      )}

      {alertToResolve && (
        <ResolveAlertDialog
          alert={alertToResolve}
          open={!!alertToResolve}
          onOpenChange={(open) => {
            if (!open) setAlertToResolve(null);
          }}
          onSuccess={() => {
            setAlertToResolve(null);
            refetch();
          }}
        />
      )}
    </DashboardLayout>
  );
}
