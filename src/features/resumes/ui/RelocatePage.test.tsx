import { describe, it, expect, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderApp } from '@/test/app';

beforeEach(() => window.localStorage.setItem('callback:space', 'sample'));

describe('RelocatePage', () => {
  it('translates the resume for the US and lets the user fix lines', async () => {
    const { user } = await renderApp('/resumes/r-main/relocate');
    await expect(
      screen.findByRole('heading', { name: 'Адаптация под международный рынок' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('Имя: Viacheslav Dodonov')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /США/ }));
    expect(screen.getByRole('heading', { name: 'Проверка: США' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Перевести на английский' }));
    await expect(
      screen.findByRole('heading', { name: 'Резюме · США' }, { timeout: 3000 }),
    ).resolves.toBeInTheDocument();
    const sheet = screen.getByRole('article');
    expect(within(sheet).getByRole('heading', { name: 'Viacheslav Dodonov' })).toBeInTheDocument();
    expect(within(sheet).getByText('Junior Data Analyst')).toBeInTheDocument();
    expect(
      within(sheet).getByText('Built weekly Power BI reports for the procurement team'),
    ).toBeInTheDocument();
    expect(within(sheet).getByText('Jun 2025 – Aug 2025')).toBeInTheDocument();
    expect(screen.getByText('Все строки переведены')).toBeInTheDocument();

    const field = screen.getByRole('textbox', { name: 'Ритейл Медиа' });
    await user.clear(field);
    await user.type(field, 'Retail Media');
    expect(within(sheet).getByText('Retail Media')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Вернуть перевод' })[0]);
    expect(within(sheet).getByText('Riteil Media')).toBeInTheDocument();
  }, 10_000);
});
