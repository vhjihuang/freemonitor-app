'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Filter } from 'lucide-react';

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
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Filter className="h-5 w-5" />
          过滤器
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-4">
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

        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium">设备名称</label>
          <Input
            placeholder="搜索设备名称"
            value={deviceName}
            onChange={(e) => onDeviceNameChange(e.target.value)}
          />
        </div>

        <div className="md:col-span-4">
          <Button variant="outline" onClick={onReset}>
            重置过滤器
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
