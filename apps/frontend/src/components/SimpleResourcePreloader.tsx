'use client';

import { useEffect } from 'react';

export function SimpleResourcePreloader() {
  useEffect(() => {
    const statsLink = document.createElement('link');
    statsLink.rel = 'prefetch';
    statsLink.as = 'fetch';
    statsLink.href = '/api/dashboard/stats';
    statsLink.crossOrigin = 'anonymous';
    document.head.appendChild(statsLink);

    console.log('🚀 关键资源预加载已完成');
  }, []);

  return null;
}

export function usePerformanceMonitor() {
  useEffect(() => {
    if (typeof window !== 'undefined' && 'performance' in window) {
      window.addEventListener('load', () => {
        setTimeout(() => {
          const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
          
          if (navigation) {
            const lcp = performance.getEntriesByType('largest-contentful-paint')[0];
            const domContentLoaded = navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart;
            const loadComplete = navigation.loadEventEnd - navigation.loadEventStart;
            
            console.log('📊 性能指标:');
            console.log(`  LCP: ${lcp ? lcp.startTime.toFixed(0) : '未检测到'}ms`);
            console.log(`  DOM内容加载: ${domContentLoaded.toFixed(0)}ms`);
            console.log(`  页面加载完成: ${loadComplete.toFixed(0)}ms`);
            
            if (lcp && lcp.startTime > 1500) {
              console.warn('⚠️ LCP超过1500ms，可能需要进一步优化');
            }
          }
        }, 1000);
      });
    }
  }, []);
}