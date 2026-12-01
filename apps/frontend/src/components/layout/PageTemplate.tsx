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
            <div className="border-b border-gray-200 bg-white px-6 py-4">
              <h1 className="text-2xl font-semibold text-gray-900">{currentPage}</h1>
            </div>
            
            <main className="flex-1 overflow-y-auto p-6 bg-gray-50 dark:bg-gray-900">
              {children}
            </main>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}