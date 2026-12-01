'use client';

import { useEffect, useState } from 'react';
import { refreshCsrfToken } from '@/lib/csrf';

interface CsrfProviderProps {
  children: React.ReactNode;
}

export function CsrfProvider({ children }: CsrfProviderProps) {
  const [, setIsInitialized] = useState(false);

  useEffect(() => {
    const initializeCsrf = async () => {
      try {
        await refreshCsrfToken();
        setIsInitialized(true);
      } catch (error) {
        console.error('初始化CSRF令牌失败:', error);
        setIsInitialized(true);
      }
    };

    initializeCsrf();
  }, []);

  return <>{children}</>;
}