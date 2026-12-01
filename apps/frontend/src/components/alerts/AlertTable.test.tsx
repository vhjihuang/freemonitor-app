import { fireEvent, render, screen } from '@testing-library/react';
import { Alert } from '@freemonitor/types';
import { AlertTable } from './AlertTable';

const createAlert = (overrides: Partial<Alert> = {}): Alert =>
  ({
    id: 'alert-1',
    deviceId: 'device-1',
    message: 'CPU 使用率过高',
    type: 'CPU',
    severity: 'WARNING',
    status: 'UNACKNOWLEDGED',
    createdAt: '2026-12-01T10:00:00.000Z',
    isResolved: false,
    device: { id: 'device-1', name: '主路由器', ipAddress: '192.168.1.1' },
    ...overrides,
  }) as unknown as Alert;

const renderTable = (overrides: Partial<Alert> = {}, selectedAlertIds: string[] = []) => {
  const handlers = {
    onToggleAll: jest.fn(),
    onToggleOne: jest.fn(),
    onAcknowledge: jest.fn(),
    onResolve: jest.fn(),
  };
  render(
    <AlertTable
      alerts={[createAlert(overrides)]}
      selectedAlertIds={selectedAlertIds}
      {...handlers}
    />
  );
  return handlers;
};

describe('AlertTable', () => {
  it('渲染设备名称、IP 与告警消息', () => {
    renderTable();

    expect(screen.getByText('主路由器')).toBeInTheDocument();
    expect(screen.getByText('192.168.1.1')).toBeInTheDocument();
    expect(screen.getByText('CPU 使用率过高')).toBeInTheDocument();
  });

  it('点击行触发选中回调', () => {
    const { onToggleOne } = renderTable();

    fireEvent.click(screen.getByText('CPU 使用率过高'));

    expect(onToggleOne).toHaveBeenCalledWith('alert-1');
  });

  it('已选中的告警显示勾选状态', () => {
    renderTable({}, ['alert-1']);

    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(checkboxes[1].checked).toBe(true);
  });

  it('未确认告警的确认按钮可用、解决按钮禁用', () => {
    renderTable();

    expect(screen.getByRole('button', { name: '确认' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '解决' })).toBeDisabled();
  });

  it('已确认告警的确认按钮禁用、解决按钮可用', () => {
    renderTable({ status: 'ACKNOWLEDGED' });

    expect(screen.getByRole('button', { name: '确认' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '解决' })).toBeEnabled();
  });

  it('点击确认按钮不触发行选中', () => {
    const { onAcknowledge, onToggleOne } = renderTable();

    fireEvent.click(screen.getByRole('button', { name: '确认' }));

    expect(onAcknowledge).toHaveBeenCalledTimes(1);
    expect(onToggleOne).not.toHaveBeenCalled();
  });

  it('点击解决按钮回传对应告警', () => {
    const { onResolve } = renderTable({ status: 'ACKNOWLEDGED' });

    fireEvent.click(screen.getByRole('button', { name: '解决' }));

    expect(onResolve).toHaveBeenCalledWith(expect.objectContaining({ id: 'alert-1' }));
  });

  it('表头复选框全选时触发全选回调', () => {
    const { onToggleAll } = renderTable();

    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    fireEvent.click(checkboxes[0]);

    expect(onToggleAll).toHaveBeenCalledTimes(1);
  });
});
