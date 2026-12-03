'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface AlertFiltersCardProps {
  severity: string;
  status: string;
  deviceName: string;
  onSeverityChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onDeviceNameChange: (value: string) => void;
  onReset: () => void;
}

export function AlertFiltersCard({
  severity,
  status,
  deviceName,
  onSeverityChange,
  onStatusChange,
  onDeviceNameChange,
  onReset,
}: AlertFiltersCardProps) {
  return (
    <Card>
      <CardContent className="grid min-w-0 grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-4 md:p-5">
        <div className="space-y-2">
          <label className="text-sm font-medium">严重程度</label>
          <Select value={severity} onValueChange={onSeverityChange}>
            <SelectTrigger>
              <SelectValue placeholder="选择严重程度" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部</SelectItem>
              <SelectItem value="CRITICAL">严重</SelectItem>
              <SelectItem value="ERROR">错误</SelectItem>
              <SelectItem value="WARNING">警告</SelectItem>
              <SelectItem value="INFO">信息</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">状态</label>
          <Select value={status} onValueChange={onStatusChange}>
            <SelectTrigger>
              <SelectValue placeholder="选择状态" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部</SelectItem>
              <SelectItem value="unacknowledged">未确认</SelectItem>
              <SelectItem value="acknowledged">已确认</SelectItem>
              <SelectItem value="resolved">已解决</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2 xl:col-span-2">
          <label className="text-sm font-medium">设备名称</label>
          <Input
            placeholder="搜索设备名称"
            value={deviceName}
            onChange={(e) => onDeviceNameChange(e.target.value)}
          />
        </div>

        <div className="sm:col-span-2 xl:col-span-4 xl:flex xl:justify-end">
          <Button variant="outline" onClick={onReset}>
            重置筛选
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
