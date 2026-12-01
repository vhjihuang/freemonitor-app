import { fireEvent, render, screen } from '@testing-library/react';
import { AlertListPagination } from './AlertListPagination';

describe('AlertListPagination', () => {
  it('显示记录总数与页码信息', () => {
    render(<AlertListPagination page={1} total={25} totalPages={3} onPageChange={jest.fn()} />);

    expect(screen.getByText('共 25 条记录，第 1 页，共 3 页')).toBeInTheDocument();
  });

  it('点击下一页回传页码 2', () => {
    const onPageChange = jest.fn();
    render(<AlertListPagination page={1} total={25} totalPages={3} onPageChange={onPageChange} />);

    fireEvent.click(screen.getByText('2'));

    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('第一页时上一页不可点击', () => {
    render(<AlertListPagination page={1} total={25} totalPages={3} onPageChange={jest.fn()} />);

    const previous = screen.getByLabelText('Go to previous page');
    expect(previous.className).toContain('pointer-events-none');
  });

  it('末页时下一页不可点击', () => {
    render(<AlertListPagination page={3} total={25} totalPages={3} onPageChange={jest.fn()} />);

    const next = screen.getByLabelText('Go to next page');
    expect(next.className).toContain('pointer-events-none');
  });

  it('中间页显示省略号占位', () => {
    render(<AlertListPagination page={5} total={100} totalPages={10} onPageChange={jest.fn()} />);

    expect(screen.getAllByText('More pages')).toHaveLength(2);
  });
});
