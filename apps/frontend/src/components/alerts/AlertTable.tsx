'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert } from '@freemonitor/types';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { AlertSeverityBadge } from './AlertSeverityBadge';
import { AlertStatusBadge } from './AlertStatusBadge';

interface AlertTableProps {
  alerts: Alert[];
  selectedAlertIds: string[];
  onToggleAll: () => void;
  onToggleOne: (alertId: string) => void;
  onAcknowledge: (alert: Alert) => void;
  onResolve: (alert: Alert) => void;
}

export function AlertTable({
  alerts,
  selectedAlertIds,
  onToggleAll,
  onToggleOne,
  onAcknowledge,
  onResolve,
}: AlertTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-12">
            <input
              type="checkbox"
              checked={selectedAlertIds.length === alerts.length && alerts.length > 0}
              onChange={onToggleAll}
              className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
            />
          </TableHead>
          <TableHead>设备</TableHead>
          <TableHead>消息</TableHead>
          <TableHead>严重程度</TableHead>
          <TableHead>类型</TableHead>
          <TableHead>状态</TableHead>
          <TableHead>创建时间</TableHead>
          <TableHead className="text-right">操作</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {alerts.map((alert) => (
          <TableRow
            key={alert.id}
            className={cn('cursor-pointer', selectedAlertIds.includes(alert.id) && 'bg-muted')}
            onClick={() => onToggleOne(alert.id)}
          >
            <TableCell>
              <input
                type="checkbox"
                checked={selectedAlertIds.includes(alert.id)}
                onChange={() => onToggleOne(alert.id)}
                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
            </TableCell>
            <TableCell>
              <div className="font-medium">{alert.device?.name || '未知设备'}</div>
              <div className="text-xs text-muted-foreground">
                {alert.device?.ipAddress}
              </div>
            </TableCell>
            <TableCell className="max-w-xs truncate">
              {alert.message}
            </TableCell>
            <TableCell>
              <AlertSeverityBadge severity={alert.severity} />
            </TableCell>
            <TableCell>
              <Badge variant="outline">{alert.type}</Badge>
            </TableCell>
            <TableCell>
              <AlertStatusBadge status={alert.status} />
            </TableCell>
            <TableCell>
              {format(new Date(alert.createdAt), 'yyyy-MM-dd HH:mm:ss')}
            </TableCell>
            <TableCell className="text-right">
              <div className="flex justify-end gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAcknowledge(alert);
                  }}
                  disabled={alert.status === 'ACKNOWLEDGED' || alert.status === 'RESOLVED'}
                >
                  确认
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onResolve(alert);
                  }}
                  disabled={alert.status !== 'ACKNOWLEDGED'}
                >
                  解决
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
