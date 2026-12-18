import { describe, it, expect } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import { renderApp } from '@/test/app';

describe('CompetitionCard', () => {
  it('shows competition for the profile roles and regions', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    await renderApp('/stats');
    const { saveProfile } = await import('@/features/profile/model/store');
    act(() =>
      saveProfile({ roles: ['Аналитик данных', 'Продуктовый аналитик'], cities: 'Москва' }),
    );
    await screen.findByRole('heading', { name: 'Конкуренция' });
    const table = screen
      .getAllByRole('table')
      .find((t) => within(t).queryByRole('columnheader', { name: 'Резюме на вакансию' }))!;
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
      'Аналитик данных',
      'Аналитик данных',
      'Продуктовый аналитик',
      'Продуктовый аналитик',
    ]);
    expect(rows[2]).toHaveTextContent('Москва');
    expect(rows[2]).toHaveTextContent('14,2');
    expect(rows[2]).toHaveTextContent('+0,7');
    expect(within(rows[2]).getByText('Очень высокая')).toBeInTheDocument();
    expect(
      screen.getByText(/«Продуктовый аналитик»: больше 14 резюме на вакансию/),
    ).toBeInTheDocument();
  });

  it('asks for roles when the profile has none', async () => {
    const { user, router } = await renderApp('/stats');
    const { saveProfile } = await import('@/features/profile/model/store');
    act(() => saveProfile({ roles: [] }));
    expect(
      await screen.findByText(
        'Укажите роли в профиле поиска, и здесь появится конкуренция по ним.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Профиль поиска' }));
    expect(router.state.location.pathname).toBe('/settings/profile');
  });
});
