'use client';

import { StatsCard } from './StatsCard';
import { Server, Wifi, WifiOff, AlertCircle } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useDashboardStats } from '@/hooks/useDashboardStats';

export function StatsOverview() {
  const { isAuthenticated, isLoading } = useAuth();
  
  const { 
    data: stats, 
    error: statsError, 
    isLoading: statsLoading,
    isFetching: statsFetching,
  } = useDashboardStats({
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    enabled: isAuthenticated,
  });

  const loading = isLoading || (statsLoading && !stats);
  const error = statsError ? getErrorMessage(statsError) : null;
  const isRefreshing = statsFetching && stats;

  function getErrorMessage(error: Error): string {
    if (error.message.includes('认证') || error.message.includes('401')) {
      return '认证已过期，请重新登录';
    }
    if (error.message.includes('网络') || error.message.includes('连接')) {
      return '网络连接失败，请检查网络设置';
    }
    return '无法获取仪表盘数据，请稍后重试';
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatsCard title="在线设备" value={0} icon={<Wifi />} description="加载中..." color="green" loading />
        <StatsCard title="离线设备" value={0} icon={<WifiOff />} description="加载中..." color="red" loading />
        <StatsCard title="总设备数" value={0} icon={<Server />} description="加载中..." color="blue" loading />
        <StatsCard title="活跃告警" value={0} icon={<AlertCircle />} description="加载中..." color="yellow" loading />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatsCard title="在线设备" value={0} icon={<Wifi />} description="请登录以查看数据" color="green" />
        <StatsCard title="离线设备" value={0} icon={<WifiOff />} description="请登录以查看数据" color="red" />
        <StatsCard title="总设备数" value={0} icon={<Server />} description="请登录以查看数据" color="blue" />
        <StatsCard title="活跃告警" value={0} icon={<AlertCircle />} description="请登录以查看数据" color="yellow" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatsCard title="在线设备" value={0} icon={<Wifi />} description="获取数据中..." color="green" loading />
        <StatsCard title="离线设备" value={0} icon={<WifiOff />} description="获取数据中..." color="red" loading />
        <StatsCard title="总设备数" value={0} icon={<Server />} description="获取数据中..." color="blue" loading />
        <StatsCard title="活跃告警" value={0} icon={<AlertCircle />} description="获取数据中..." color="yellow" loading />
      </div>
    );
  }

  if (isRefreshing) {
    return (
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatsCard 
          title="在线设备" 
          value={stats?.onlineDevices || 0} 
          icon={<Wifi />} 
          description={stats?.totalDevices > 0 ? `占比 ${((stats?.onlineDevices || 0) / stats.totalDevices * 100).toFixed(1)}%` : '无设备'} 
          color="green" 
          isRefreshing={true}
        />
        <StatsCard 
          title="离线设备" 
          value={stats?.offlineDevices || 0} 
          icon={<WifiOff />} 
          description={stats?.totalDevices > 0 ? `占比 ${((stats?.offlineDevices || 0) / stats.totalDevices * 100).toFixed(1)}%` : '无设备'} 
          color="red" 
          isRefreshing={true}
        />
        <StatsCard 
          title="总设备数" 
          value={stats?.totalDevices || 0} 
          icon={<Server />} 
          description="所有设备总数" 
          color="blue" 
          isRefreshing={true}
        />
        <StatsCard 
          title="活跃告警" 
          value={stats?.activeAlerts || 0} 
          icon={<AlertCircle />} 
          description="未解决的告警" 
          color="yellow" 
          isRefreshing={true}
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatsCard title="在线设备" value={0} icon={<Wifi />} description={error} color="green" />
        <StatsCard title="离线设备" value={0} icon={<WifiOff />} description={error} color="red" />
        <StatsCard title="总设备数" value={0} icon={<Server />} description={error} color="blue" />
        <StatsCard title="活跃告警" value={0} icon={<AlertCircle />} description={error} color="yellow" />
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatsCard title="在线设备" value={0} icon={<Wifi />} description="暂无数据" color="green" />
        <StatsCard title="离线设备" value={0} icon={<WifiOff />} description="暂无数据" color="red" />
        <StatsCard title="总设备数" value={0} icon={<Server />} description="暂无数据" color="blue" />
        <StatsCard title="活跃告警" value={0} icon={<AlertCircle />} description="暂无数据" color="yellow" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
      <StatsCard
        title="在线设备"
        value={stats.onlineDevices}
        icon={<Wifi />}
        description={stats.totalDevices > 0 ? `占比 ${((stats.onlineDevices / stats.totalDevices) * 100).toFixed(1)}%` : '无设备'}
        color="green"
      />
      <StatsCard
        title="离线设备"
        value={stats.offlineDevices}
        icon={<WifiOff />}
        description={stats.totalDevices > 0 ? `占比 ${((stats.offlineDevices / stats.totalDevices) * 100).toFixed(1)}%` : '无设备'}
        color="red"
      />
      <StatsCard
        title="总设备数"
        value={stats.totalDevices}
        icon={<Server />}
        description="所有设备总数"
        color="blue"
      />
      <StatsCard
        title="活跃告警"
        value={stats.activeAlerts}
        icon={<AlertCircle />}
        description="未解决的告警"
        color="yellow"
      />
    </div>
  );
}