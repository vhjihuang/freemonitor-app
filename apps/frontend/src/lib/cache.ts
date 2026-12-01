import { LRUCache } from 'lru-cache';

export interface CacheConfig {
  max: number;
  ttl: number;
  updateAgeOnGet: boolean;
  allowStale: boolean;
}

const DEFAULT_CONFIG: CacheConfig = {
  max: 1000,
  ttl: 30 * 60 * 1000,
  updateAgeOnGet: true,
  allowStale: true,
};

export interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  clears: number;
  size: number;
  maxSize: number;
  hitRate: number;
}

export class CacheManager {
  private cache: LRUCache<string, any>;
  private config: CacheConfig;
  private stats: CacheStats;
  private name: string;

  constructor(name: string, config?: Partial<CacheConfig>) {
    this.name = name;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      clears: 0,
      size: 0,
      maxSize: this.config.max,
      hitRate: 0,
    };
    
    this.cache = new LRUCache({
      max: this.config.max,
      ttl: this.config.ttl,
      updateAgeOnGet: this.config.updateAgeOnGet,
      allowStale: this.config.allowStale,
    });
  }

  get<T>(key: string): T | undefined {
    try {
      const value = this.cache.get(key);
      
      if (value !== undefined) {
        this.stats.hits++;
        this.updateHitRate();
        console.log(`[${this.name}] 缓存命中: ${key}`);
      } else {
        this.stats.misses++;
        this.updateHitRate();
        console.log(`[${this.name}] 缓存未命中: ${key}`);
      }
      
      return value as T | undefined;
    } catch (error) {
      console.error(`[${this.name}] 获取缓存失败:`, error);
      return undefined;
    }
  }

  set<T>(key: string, value: T, ttl?: number): void {
    try {
      this.cache.set(key, value, { ttl });
      this.stats.sets++;
      this.stats.size = this.cache.size;
      console.log(`[${this.name}] 缓存设置: ${key} (TTL: ${ttl || this.config.ttl}ms)`);
    } catch (error) {
      console.error(`[${this.name}] 设置缓存失败:`, error);
    }
  }

  delete(key: string): boolean {
    try {
      const deleted = this.cache.delete(key);
      if (deleted) {
        this.stats.deletes++;
        this.stats.size = this.cache.size;
        console.log(`[${this.name}] 缓存删除: ${key}`);
      }
      return deleted;
    } catch (error) {
      console.error(`[${this.name}] 删除缓存失败:`, error);
      return false;
    }
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  clear(): void {
    try {
      this.cache.clear();
      this.stats.clears++;
      this.stats.size = 0;
      console.log(`[${this.name}] 缓存已清空`);
    } catch (error) {
      console.error(`[${this.name}] 清空缓存失败:`, error);
    }
  }

  size(): number {
    return this.cache.size;
  }

  getStats(): CacheStats {
    this.stats.size = this.cache.size;
    this.stats.maxSize = this.config.max;
    this.updateHitRate();
    return { ...this.stats };
  }

  resetStats(): void {
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      clears: 0,
      size: this.cache.size,
      maxSize: this.config.max,
      hitRate: 0,
    };
  }

  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  cleanup(): void {
    try {
      this.stats.size = this.cache.size;
      console.log(`[${this.name}] 缓存清理完成，大小: ${this.cache.size}`);
    } catch (error) {
      console.error(`[${this.name}] 缓存清理失败:`, error);
    }
  }

  private updateHitRate(): void {
    const total = this.stats.hits + this.stats.misses;
    this.stats.hitRate = total > 0 ? (this.stats.hits / total) * 100 : 0;
  }
}

export const caches = {
  csrf: new CacheManager('csrf', {
    max: 10,
    ttl: 15 * 60 * 1000,
    updateAgeOnGet: true,
    allowStale: true,
  }),

  dashboard: new CacheManager('dashboard', {
    max: 100,
    ttl: 30 * 1000,
    updateAgeOnGet: true,
    allowStale: true,
  }),

  api: new CacheManager('api', {
    max: 500,
    ttl: 5 * 60 * 1000,
    updateAgeOnGet: true,
    allowStale: false,
  }),

  user: new CacheManager('user', {
    max: 50,
    ttl: 10 * 60 * 1000,
    updateAgeOnGet: true,
    allowStale: true,
  }),
};

export function createCache(name: string, config?: Partial<CacheConfig>): CacheManager {
  return new CacheManager(name, config);
}

export function getAllCacheStats(): Record<string, CacheStats> {
  const stats: Record<string, CacheStats> = {};
  
  Object.entries(caches).forEach(([name, cache]) => {
    stats[name] = cache.getStats();
  });
  
  return stats;
}

export function clearAllCaches(): void {
  Object.values(caches).forEach(cache => {
    cache.clear();
  });
  console.log('所有缓存已清空');
}