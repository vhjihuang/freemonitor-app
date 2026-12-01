import { fireEvent, render, screen } from '@testing-library/react';
import { RealtimeChartHeader } from './RealtimeChartHeader';

const renderHeader = (props: Partial<React.ComponentProps<typeof RealtimeChartHeader>> = {}) => {
  const handlers = {
    onToggleStream: jest.fn(),
  };
  render(
    <RealtimeChartHeader
      isStreaming={false}
      isStreamingBusy={false}
      isStreamingDisabled={false}
      isRefreshing={false}
      {...handlers}
      {...props}
    />
  );
  return handlers;
};

describe('RealtimeChartHeader', () => {
  it('渲染标题与开启推送按钮', () => {
    renderHeader();

    expect(screen.getByText('实时数据图表')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '启动实时指标推送' })).toBeInTheDocument();
    expect(screen.getByText('开启推送')).toBeInTheDocument();
  });

  it('推送中显示关闭推送按钮', () => {
    renderHeader({ isStreaming: true });

    expect(screen.getByRole('button', { name: '停止实时指标推送' })).toBeInTheDocument();
    expect(screen.getByText('关闭推送')).toBeInTheDocument();
  });

  it('推送按钮禁用时不可点击', () => {
    renderHeader({ isStreamingDisabled: true });

    expect(screen.getByRole('button', { name: '启动实时指标推送' })).toBeDisabled();
  });

  it('点击推送按钮触发回调', () => {
    const { onToggleStream } = renderHeader();

    fireEvent.click(screen.getByRole('button', { name: '启动实时指标推送' }));

    expect(onToggleStream).toHaveBeenCalledTimes(1);
  });

  it('未传入刷新回调时刷新按钮禁用', () => {
    renderHeader();

    expect(screen.getByRole('button', { name: '刷新数据' })).toBeDisabled();
  });

  it('传入刷新回调时刷新按钮可用并触发回调', () => {
    const onRefresh = jest.fn();
    renderHeader({ onRefresh });

    fireEvent.click(screen.getByRole('button', { name: '刷新数据' }));

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('传入时间范围与回调时渲染下拉框', () => {
    renderHeader({ timeRange: '1h', onTimeRangeChange: jest.fn() });

    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });
});
