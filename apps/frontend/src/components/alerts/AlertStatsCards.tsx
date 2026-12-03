'use client';

import { Card, CardContent } from '@/components/ui/card';
import { AlertTriangle } from 'lucide-react';
import type { AlertStats } from '@/hooks/useAlerts';

const STAT_CARDS = [
  { severity: 'CRITICAL', label: '严重告警', colorClassName: 'text-red-500' },
  { severity: 'ERROR', label: '错误告警', colorClassName: 'text-orange-500' },
  { severity: 'WARNING', label: '警告告警', colorClassName: 'text-yellow-500' },
  { severity: 'INFO', label: '信息告警', colorClassName: 'text-blue-500' },
];

interface AlertStatsCardsProps {
  stats?: AlertStats[];
}

export function AlertStatsCards({ stats }: AlertStatsCardsProps) {
  return (
    <div className="grid min-w-0 grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
      {STAT_CARDS.map((card) => (
        <Card key={card.severity}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className={`h-4 w-4 shrink-0 ${card.colorClassName}`} />
              <div>
                <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
                <p className="text-2xl font-semibold leading-8 tabular-nums">
                  {stats?.find((item) => item.severity === card.severity)?._count?.id || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
