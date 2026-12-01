'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Role } from '@freemonitor/types';
import { usePermissionCheck } from '@/hooks/usePermissionCheck';

interface AuthGuardProps {
  children: React.ReactNode;
  roles?: Role[];
  redirectTo?: string;
}

export function AuthGuard({ 
  children, 
  roles, 
  redirectTo = '/login' 
}: AuthGuardProps) {
  const router = useRouter();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const { isAllowed, isLoading, isAuthenticated } = usePermissionCheck(roles);

  useEffect(() => {
    if (isLoading) {
      return;
    }

    if (!isAuthenticated) {
      setIsRedirecting(true);
      router.replace(redirectTo);
      return;
    }

    if (roles && roles.length > 0 && !isAllowed) {
      setIsRedirecting(true);
      router.replace('/unauthorized');
      return;
    }
  }, [isAuthenticated, isLoading, isAllowed, roles, router, redirectTo]);

  if (isLoading || isRedirecting) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">验证权限中...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (roles && roles.length > 0 && !isAllowed) {
    return null;
  }

  return <>{children}</>;
}