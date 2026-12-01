'use client';

import { usePathname } from 'next/navigation';
import { Navbar } from './navbar';
import { ToastContainer } from '@/components/ui/toast-container';
import { Toaster } from '@/components/ui/sonner';

type LayoutType = 'default' | 'auth' | 'dashboard' | 'fullscreen';

interface NavbarWrapperProps {
  children: React.ReactNode;
  layout?: LayoutType;
  className?: string;
}

const HIDE_NAVBAR_ROUTES = [
  '/login',
  '/register',
  '/auth'
];

function getLayoutClass(layout: LayoutType): string {
  const baseClass = "flex flex-col min-h-screen";
  
  switch (layout) {
    case 'auth':
      return `${baseClass} bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800`;
    case 'dashboard':
      return `${baseClass} bg-gray-50 dark:bg-gray-900`;
    case 'fullscreen':
      return `${baseClass}`;
    default:
      return baseClass;
  }
}

export function NavbarWrapper({ 
  children, 
  layout = 'default',
  className = '' 
}: NavbarWrapperProps) {
  const pathname = usePathname();
  
  const shouldShowNavbar = layout !== 'dashboard' && 
                          layout !== 'auth' &&
                          !HIDE_NAVBAR_ROUTES.some(path => 
                            pathname.startsWith(path)
                          );

  const layoutClass = getLayoutClass(layout);

  return (
    <div className={`${layoutClass} ${className}`}>
      {shouldShowNavbar && <Navbar />}
      <main className="flex-grow">
        {children}
      </main>
      <ToastContainer />
      <Toaster />
    </div>
  );
}