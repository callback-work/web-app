import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UseQueryResult } from '@tanstack/react-query';
import '@/app/i18n';
import { QueryView } from './QueryView';

const q = <T,>(p: Partial<UseQueryResult<T>>) =>
  ({
    isPending: false,
    isError: false,
    refetch: vi.fn<() => void>(),
    ...p,
  }) as unknown as UseQueryResult<T>;

describe('QueryView', () => {
  it('shows a skeleton while pending', () => {
    render(<QueryView q={q({ isPending: true })}>{() => <p>data</p>}</QueryView>);
    expect(screen.getByRole('status', { name: 'Загружаем' })).toBeInTheDocument();
    render(
      <QueryView q={q({ isPending: true })} skeleton={<p>свой скелет</p>}>
        {() => <p>data</p>}
      </QueryView>,
    );
    expect(screen.getByText('свой скелет')).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    const query = q({ isError: true });
    render(<QueryView q={query}>{() => <p>data</p>}</QueryView>);
    await userEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(query.refetch).toHaveBeenCalledWith();
  });

  it('shows the empty state for an empty array or a custom check', () => {
    render(
      <QueryView q={q({ data: [] })} empty={<p>пусто</p>}>
        {() => <p>data</p>}
      </QueryView>,
    );
    expect(screen.getByText('пусто')).toBeInTheDocument();
    render(
      <QueryView
        q={q({ data: { n: 0 } })}
        empty={<p>ноль</p>}
        isEmpty={(d: { n: number }) => d.n === 0}
      >
        {() => <p>data</p>}
      </QueryView>,
    );
    expect(screen.getByText('ноль')).toBeInTheDocument();
  });

  it('renders data, also when empty without an empty state', () => {
    render(
      <QueryView q={q({ data: [1, 2] })}>
        {(d: number[]) => <p>сумма {d.reduce((a, b) => a + b, 0)}</p>}
      </QueryView>,
    );
    expect(screen.getByText('сумма 3')).toBeInTheDocument();
    render(<QueryView q={q({ data: [] })}>{(d: number[]) => <p>длина {d.length}</p>}</QueryView>);
    expect(screen.getByText('длина 0')).toBeInTheDocument();
  });
});
