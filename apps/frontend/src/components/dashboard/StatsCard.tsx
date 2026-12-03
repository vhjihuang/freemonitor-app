'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface StatsCardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  description: string;
  color: 'green' | 'red' | 'blue' | 'yellow';
  loading?: boolean;
  isRefreshing?: boolean;
}

const colorClasses = {
  green: 'text-green-600',
  red: 'text-red-600',
  blue: 'text-blue-600',
  yellow: 'text-yellow-600',
};

export function StatsCard({ title, value, icon, description, color, loading, isRefreshing }: StatsCardProps) {
  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
          <Skeleton className="h-4 w-4" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-20 mb-1" />
          <Skeleton className="h-3 w-24" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className="relative">
          <div className={colorClasses[color]}>{icon}</div>
          {isRefreshing && (
            <div className="absolute -top-1 -right-1">
              <div className="h-3 w-3 rounded-full bg-blue-500 animate-ping opacity-75"></div>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-1">
        <div className={`text-2xl font-semibold leading-8 tabular-nums ${colorClasses[color]}`}>{value}</div>
        <p className="text-xs leading-4 text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}