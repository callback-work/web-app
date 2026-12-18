import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

async function open(path: string, sample = false) {
  vi.resetModules();
  indexedDB = new IDBFactory();
  if (sample) {
    window.localStorage.setItem('callback:space', 'sample');
  }
  const { openData } = await import('@/app/data');
  await openData();
  const { renderApp } = await import('@/test/app');
  return renderApp(path);
}

const path = (name: string) => `/company/${encodeURIComponent(name)}`;

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('offline');
    }),
  );
});

describe('CompanyPage', () => {
  it('shows a not found state for an unknown company', async () => {
    const { user, router } = await open(path('Нет Такой'));
    await expect(screen.findByText('Нет Такой: ничего нет')).resolves.toBeInTheDocument();
    expect(
      screen.getByText('В Callback нет ни вакансий, ни откликов, ни цели с этой компанией.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'К вакансиям' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/vacancies'));
  });

  it('summarises applications, vacancies and history of a sample company', async () => {
    await open(path('Финтех Плюс'), true);
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Финтех Плюс' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('Всё, что было с компанией')).toBeInTheDocument();
    const summary = await screen.findByRole('region', { name: 'Коротко' });
    await waitFor(() =>
      expect(within(summary).getByText(/Откликались 1 раз, ответили 1 из 1/)).toBeInTheDocument(),
    );
    expect(within(summary).getByText(/Дальше всего дошли до этапа/)).toBeInTheDocument();
    const where = screen.getByRole('region', { name: 'Вакансии и отклики' });
    expect(within(where).getAllByText('Junior Product Analyst')).toHaveLength(2);
    expect(within(where).getByText(/совпадение 78%/)).toBeInTheDocument();
    expect(within(where).getByText('Ваш отклик')).toBeInTheDocument();
    const history = screen.getByRole('region', { name: 'История' });
    expect(
      within(history).getByText('Будем рады пообщаться. Удобно 9 или 10 декабря?'),
    ).toBeInTheDocument();
    const asks = screen.getByRole('region', { name: 'Что они просят' });
    expect(within(asks).getByText('Amplitude')).toBeInTheDocument();
    expect(within(asks).getByText(/не подтвержден/)).toBeInTheDocument();
  });

  it('matches the company name case-insensitively', async () => {
    await open(path('финтех плюс'), true);
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Финтех Плюс' }),
    ).resolves.toBeInTheDocument();
  });

  it('turns a company into a target with a chosen tier and removes it again', async () => {
    const { user } = await open(path('Северный код'), true);
    const card = await screen.findByRole('region', { name: 'Цель' });
    await user.click(within(card).getByRole('radio', { name: /Мечта/ }));
    await user.click(within(card).getByRole('button', { name: 'Добавить в цели' }));
    await expect(screen.findByText('Компания в целях')).resolves.toBeInTheDocument();
    await expect(screen.findByText('В целях: Мечта')).resolves.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Люди внутри' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Следующий шаг' })).toBeInTheDocument();
    const tier = within(screen.getByRole('region', { name: 'Цель' })).getByRole('radiogroup', {
      name: 'Уровень',
    });
    await user.click(within(tier).getByRole('radio', { name: 'Запасной' }));
    await expect(screen.findByText('В целях: Запасной вариант')).resolves.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ещё: Северный код' }));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Убрать из целей', hidden: true }),
    );
    await expect(screen.findByText('Северный код больше не в целях')).resolves.toBeInTheDocument();
    await expect(screen.findByText('Всё, что было с компанией')).resolves.toBeInTheDocument();
  });

  it('saves the careers page of a target on blur', async () => {
    const { user } = await open(path('Альфа Лаб'), true);
    const card = await screen.findByRole('region', { name: 'Цель' });
    await user.click(within(card).getByRole('button', { name: 'Добавить в цели' }));
    const field = await screen.findByLabelText('Страница вакансий или канал');
    await user.type(field, 'https://alfa.example/jobs');
    await user.tab();
    const link = await screen.findByRole('link', { name: 'Открыть' });
    expect(link).toHaveAttribute('href', 'https://alfa.example/jobs');
  });

  it('offers Pro instead of targets on the free plan', async () => {
    const { router } = await open('/today', true);
    const { setDemo } = await import('@/shared/lib/demo');
    setDemo({ plan: 'free' });
    await router.navigate({ to: '/company/$name', params: { name: 'Финтех Плюс' } });
    const card = await screen.findByRole('region', { name: 'Цель' });
    expect(within(card).getByRole('link', { name: 'Цели в Pro' })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Добавить в цели' })).not.toBeInTheDocument();
  });
});
