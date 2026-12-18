import { describe, it, expect, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import { setDemo } from '@/shared/lib/demo';
import { daysAgo, openAt, resetData, section, seedApps } from '../testkit';

beforeEach(async () => {
  setDemo({ plan: 'pro' });
  await resetData();
});

describe('StatsPage', () => {
  it('shows the empty state without sent applications', async () => {
    const r = await openAt('/stats');
    await seedApps([
      {
        company: 'Сохр',
        title: 'x',
        source: 'hh',
        status: 'sent',
        sentAt: daysAgo(1),
        patch: {
          status: 'saved',
          history: [{ status: 'saved', at: daysAgo(1), source: 'manual' }],
        },
      },
    ]);
    await r.client.invalidateQueries();
    await expect(screen.findByText('Статистики пока нет')).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'К вакансиям' })).toBeInTheDocument();
  });

  it('computes the funnel, replies and sources', async () => {
    const r = await openAt('/stats');
    await seedApps([
      {
        company: 'A',
        title: 'x',
        source: 'hh',
        status: 'sent',
        sentAt: daysAgo(10),
        patch: {
          status: 'interview',
          history: [
            { status: 'sent', at: daysAgo(10), source: 'manual' },
            { status: 'invited', at: daysAgo(6), source: 'mail' },
            { status: 'interview', at: daysAgo(5), source: 'manual' },
          ],
        },
      },
      {
        company: 'B',
        title: 'x',
        source: 'hh',
        status: 'sent',
        sentAt: daysAgo(8),
        patch: {
          status: 'rejected',
          archived: true,
          history: [
            { status: 'sent', at: daysAgo(8), source: 'manual' },
            { status: 'rejected', at: daysAgo(6), source: 'mail' },
          ],
        },
      },
      { company: 'C', title: 'x', source: 'site', status: 'sent', sentAt: daysAgo(2) },
      { company: 'D', title: 'x', source: 'site', status: 'viewed', sentAt: daysAgo(1) },
    ]);
    await r.client.invalidateQueries();
    await expect(
      screen.findByText(
        'Мало данных для точных выводов: нужно хотя бы 10 откликов, сейчас 4. Цифры ниже пока ориентир.',
      ),
    ).resolves.toBeInTheDocument();
    const funnel = within(section('Воронка'))
      .getAllByRole('listitem')
      .map((li) =>
        [...li.querySelectorAll('span')]
          .map((s) => s.textContent!.replaceAll(/\s/g, ''))
          .filter(Boolean)
          .join(':'),
      );
    expect(funnel).toStrictEqual([
      'Отправлен:4',
      'Просмотрен:2:50%',
      'Тестовое:1:50%',
      'Пригласили:1:100%',
      'Собеседование:1:100%',
      'Оффер:0:0%',
    ]);
    expect(screen.getByText('2 из 4')).toBeInTheDocument();
    expect(screen.getByText('от 2 до 4 дней')).toBeInTheDocument();
    const sources = within(section('Откуда отклики'));
    expect(sources.getByText('hh.ru')).toBeInTheDocument();
    expect(sources.getByText('Сайт компании')).toBeInTheDocument();
    expect(sources.getByText('ответили 2 из 2')).toBeInTheDocument();
    expect(sources.getByText('ответили 0 из 2')).toBeInTheDocument();
  });

  it('switches the weekly series', async () => {
    localStorage.setItem('callback:space', 'sample');
    const { user } = await openAt('/stats');
    const weeks = await screen.findByRole('heading', { name: 'По неделям' });
    const card = weeks.closest('section') as HTMLElement;
    const table = within(card).getByRole('table', { hidden: true });
    expect(
      within(table)
        .getAllByRole('columnheader', { hidden: true })
        .map((c) => c.textContent),
    ).toStrictEqual(['Неделя с', 'Отклики', 'Ответы', 'Приглашения']);
    await user.click(within(card).getByRole('radio', { name: 'Ответы' }));
    expect(within(card).getByRole('radio', { name: 'Ответы' })).toBeChecked();
  });
});
