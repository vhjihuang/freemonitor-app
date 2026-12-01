import { render, screen } from '@testing-library/react';
import { AlertStatsCards } from './AlertStatsCards';

describe('AlertStatsCards', () => {
  it('按严重程度渲染四个统计卡片', () => {
    render(
      <AlertStatsCards
        stats={[
          { severity: 'CRITICAL', _count: { id: 3 } },
          { severity: 'ERROR', _count: { id: 5 } },
          { severity: 'WARNING', _count: { id: 7 } },
          { severity: 'INFO', _count: { id: 9 } },
        ]}
      />
    );

    expect(screen.getByText('严重告警')).toBeInTheDocument();
    expect(screen.getByText('错误告警')).toBeInTheDocument();
    expect(screen.getByText('警告告警')).toBeInTheDocument();
    expect(screen.getByText('信息告警')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();
  });

  it('缺少统计数据时四个卡片都显示 0', () => {
    render(<AlertStatsCards />);

    expect(screen.getAllByText('0')).toHaveLength(4);
  });

  it('统计数据缺少某个严重程度时该卡片显示 0', () => {
    render(<AlertStatsCards stats={[{ severity: 'CRITICAL', _count: { id: 2 } }]} />);

    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getAllByText('0')).toHaveLength(3);
  });
});
