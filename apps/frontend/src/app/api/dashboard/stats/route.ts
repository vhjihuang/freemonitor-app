import { NextRequest, NextResponse } from 'next/server';
import { rpc, unwrap } from '@/lib/rpc';

interface DashboardStats {
  onlineDevices: number;
  offlineDevices: number;
  totalDevices: number;
  activeAlerts: number;
  lastUpdated: string;
}

interface CacheEntry {
  data: DashboardStats;
  timestamp: number;
  dataType: 'critical' | 'normal' | 'slow';
}

const CACHE_CONFIGS = {
  critical: 5 * 1000,
  normal: 15 * 1000,
  slow: 30 * 1000,
};

let cachedStats: CacheEntry | null = null;

export async function GET(request: NextRequest) {
  try {
    const isBuildTime = process.env.NEXT_PHASE === 'phase-production-build';
    
    if (isBuildTime) {
      const staticStats: DashboardStats = {
        onlineDevices: 0,
        offlineDevices: 0,
        totalDevices: 0,
        activeAlerts: 0,
        lastUpdated: new Date().toISOString(),
      };
      
      return NextResponse.json({
        success: true,
        data: staticStats,
      });
    }

    const now = Date.now();
    if (cachedStats) {
      const cacheDuration = CACHE_CONFIGS[cachedStats.dataType];
      if ((now - cachedStats.timestamp) < cacheDuration) {
        return NextResponse.json({
          success: true,
          data: cachedStats.data,
        });
      }
    }

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    
    if (!token) {
      if (process.env.NODE_ENV === 'development') {
        const mockStats: DashboardStats = {
          onlineDevices: 15,
          offlineDevices: 3,
          totalDevices: 18,
          activeAlerts: 2,
          lastUpdated: new Date().toISOString(),
        };

        cachedStats = {
          data: mockStats,
          timestamp: now,
          dataType: 'normal'
        };

        return NextResponse.json({
          success: true,
          data: mockStats,
        });
      }
      
      return NextResponse.json(
        { success: false, message: '未提供认证token' },
        { status: 401 }
      );
    }

    try {
      const data = await unwrap<DashboardStats>(rpc.api.v1.dashboard.stats.$get());

      cachedStats = {
        data,
        timestamp: now,
        dataType: 'critical'
      };

      return NextResponse.json({
        success: true,
        data: data,
      });
    } catch (apiError) {
      console.error('API client error:', apiError);
      
      if (process.env.NODE_ENV === 'development') {
        const mockStats: DashboardStats = {
          onlineDevices: 15,
          offlineDevices: 3,
          totalDevices: 18,
          activeAlerts: 2,
          lastUpdated: new Date().toISOString(),
        };

        cachedStats = {
          data: mockStats,
          timestamp: now,
          dataType: 'normal'
        };

        return NextResponse.json({
          success: true,
          data: mockStats,
        });
      }
      
      throw apiError;
    }

  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    
    if (process.env.NODE_ENV === 'development') {
      const mockStats: DashboardStats = {
        onlineDevices: 15,
        offlineDevices: 3,
        totalDevices: 18,
        activeAlerts: 2,
        lastUpdated: new Date().toISOString(),
      };

      return NextResponse.json({
        success: true,
        data: mockStats,
      });
    }

    return NextResponse.json(
      { 
        success: false, 
        message: error instanceof Error ? error.message : '获取仪表盘数据失败'
      },
      { status: 500 }
    );
  }
}