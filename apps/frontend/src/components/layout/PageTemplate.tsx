'use client';

import { ReactNode } from 'react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Sidebar } from '@/components/layout/Sidebar';
import { Role } from '@freemonitor/types';

interface PageTemplateProps {
  children: ReactNode;
  currentPage: string;
  currentPath: string;
  roles?: Role[];
}

export function PageTemplate({ 
  children, 
  currentPage, 
  currentPath,
  roles 
}: PageTemplateProps) {
  return (
    <AuthGuard roles={roles}>
      <div className="flex flex-col min-h-screen">
        <div className="flex flex-1">
          <Sidebar currentPath={currentPath} />
          
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="border-b bg-card px-4 py-4 md:px-6 md:py-5">
              <h1 className="text-2xl font-semibold leading-8 tracking-tight">{currentPage}</h1>
            </div>

            <main className="flex-1 overflow-y-auto bg-muted/20 p-4 md:p-6">
              {children}
            </main>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}