import { caches } from './cache';

export function getDashboardCache(url: string, params?: Record<string, any>): any | null {
  const key = generateDashboardKey(url, params);
  return caches.dashboard.get(key);
}

export function setDashboardCache(
  url: string, 
  data: any, 
  params?: Record<string, any>, 
  customTtl?: number
): void {
  const key = generateDashboardKey(url, params);
  const ttl = customTtl || 30 * 1000;
  caches.dashboard.set(key, data, ttl);
}

export function clearDashboardCache(url?: string, params?: Record<string, any>): void {
  if (url) {
    const key = generateDashboardKey(url, params);
    caches.dashboard.delete(key);
  } else {
    caches.dashboard.clear();
  }
}

export function invalidateDashboardCacheByChangeType(
  changeType: 'device-status' | 'alert-status' | 'device-update'
): void {
  console.log(`检测到数据变更: ${changeType}，清除相关缓存`);
  
  switch (changeType) {
    case 'device-status':
    case 'device-update':
      clearDashboardCache("dashboard/stats");
      console.log('已清除仪表板统计数据缓存（设备变更）');
      break;
    case 'alert-status':
      clearDashboardCache("dashboard/stats");
      console.log('已清除仪表板统计数据缓存（告警变更）');
      break;
    default:
      console.warn(`未知的缓存失效类型: ${changeType}`);
  }
}

export async function cachedGet(
  url: string, 
  params?: Record<string, any>,
  fetchFn?: () => Promise<any>,
  ttl: number = 60 * 1000
): Promise<any> {
  const cached = getDashboardCache(url, params);
  if (cached) {
    return cached;
  }
  
  if (fetchFn) {
    const data = await fetchFn();
    setDashboardCache(url, data, params, ttl);
    return data;
  }
  
  return null;
}

function generateDashboardKey(url: string, params?: Record<string, any>): string {
  let key = url;
  
  if (params && Object.keys(params).length > 0) {
    const sortedParams = Object.keys(params)
      .sort()
      .map(key => {
        let value = params[key];
        if (typeof value === 'object' && value !== null) {
          value = JSON.stringify(value);
        }
        return `${key}=${value}`;
      })
      .join('&');
    key += `?${sortedParams}`;
  }
  
  return `${key}&v=1.0`;
}

export function getDashboardCacheStats() {
  return caches.dashboard.getStats();
}

export function cleanupDashboardCache(): void {
  caches.dashboard.cleanup();
}

export const dashboardCache = {
  get: getDashboardCache,
  set: setDashboardCache,
  clear: clearDashboardCache,
  clearByUrl: (url: string, params?: Record<string, any>) => clearDashboardCache(url, params),
  invalidateByChangeType: invalidateDashboardCacheByChangeType,
  
  actions: {
    getStats: () => getDashboardCache("dashboard/stats"),
    setStats: (data: any) => setDashboardCache("dashboard/stats", data),
    
    getDevices: (params?: Record<string, any>) => getDashboardCache("devices", params),
    setDevices: (data: any, params?: Record<string, any>) => setDashboardCache("devices", data, params),
    
    getAlerts: (params?: Record<string, any>) => getDashboardCache("alerts", params),
    setAlerts: (data: any, params?: Record<string, any>) => setDashboardCache("alerts", data, params),
  },
  
  getStats: getDashboardCacheStats,
  cleanup: cleanupDashboardCache,
};

export const dashboardCacheActions = dashboardCache.actions;