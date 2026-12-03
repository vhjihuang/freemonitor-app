'use client';

import { ReactNode, useState } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { MobileNavigation } from '@/components/layout/MobileNavigation';
import { Role } from '@freemonitor/types';
import { useAuth } from '@/hooks/useAuth';

interface DashboardLayoutProps {
  children: ReactNode;
  currentPath: string;
  roles?: Role[];
}

export function DashboardLayout({
  children,
  currentPath,
  roles
}: DashboardLayoutProps) {
  const { user } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const hasRequiredRole = !roles || roles.length === 0 ||
    (!!user?.role && roles.some((role) => user.role === role));

  if (!hasRequiredRole) {
    if (typeof window !== 'undefined') {
      window.location.href = '/unauthorized';
    }
    return null;
  }

  return (
    <div className="flex min-h-screen">
      <div className="fixed inset-y-0 left-0 z-40 hidden h-screen md:block">
        <Sidebar
          currentPath={currentPath}
          onCollapseChange={setSidebarCollapsed}
        />
      </div>

      <div
        className={`flex min-w-0 flex-1 flex-col transition-[margin-left] duration-200 motion-reduce:transition-none ${
          sidebarCollapsed ? 'md:ml-16' : 'md:ml-64'
        }`}
      >
        <div className="flex h-14 items-center border-b bg-background px-4 md:hidden">
          <MobileNavigation currentPath={currentPath} />
          <span className="ml-2 text-base font-semibold">FreeMonitor</span>
        </div>
        <main className="min-w-0 flex-1 bg-muted/20 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}