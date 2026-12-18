import { describe, it, expect, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { db } from '@/shared/api/db';

const TEXT = `Junior SQL-аналитик
Компания: Тестовая Лаборатория
Ищем аналитика в команду продукта.
Требования:
- SQL
- Python
- Tableau
- Опыт A/B тестов`;

beforeEach(() => {
  window.localStorage.setItem('callback:space', 'sample');
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request: async () => {} },
  });
});

describe('VacanciesPage', () => {
  it('lists sample vacancies by fit with scores', async () => {
    await renderApp('/vacancies');
    await expect(screen.findByRole('heading', { name: 'Вакансии' })).resolves.toBeInTheDocument();
    const rows = await screen.findAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Junior Data Analyst');
    expect(within(rows[0]).getByLabelText('86 из 100')).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Какие вакансии показать' })).toBeInTheDocument();
  });

  it('adds a pasted vacancy, shows its quick score and lists it', async () => {
    const { user, router } = await renderApp('/vacancies');
    await user.click(await screen.findByRole('button', { name: 'Добавить вакансию' }));
    const dialog = await screen.findByRole('dialog', { name: 'Добавить вакансию' });
    await user.click(within(dialog).getByLabelText('Текст вакансии'));
    await user.paste(TEXT);
    await user.click(within(dialog).getByRole('button', { name: 'Разобрать' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/vacancies\/v-/));
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Junior SQL-аналитик' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('≈75')).toBeInTheDocument();
    expect(screen.getByText('быстрая оценка')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Для этого нужна модель: свой ключ провайдера или модель на этом компьютере.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Python')).toBeInTheDocument();
    expect(screen.getByText('Tableau')).toBeInTheDocument();

    await router.navigate({ to: '/vacancies' });
    const rows = await screen.findAllByRole('listitem');
    const added = rows.find((x) => x.textContent?.includes('Junior SQL-аналитик'))!;
    expect(within(added).getByLabelText('≈75 из 100')).toBeInTheDocument();
    expect(within(added).getByText('Свежая')).toBeInTheDocument();
  });

  it('rejects text that is not a vacancy and a bare link', async () => {
    const { user } = await renderApp('/vacancies?add=true');
    const dialog = await screen.findByRole('dialog', { name: 'Добавить вакансию' });
    await user.type(within(dialog).getByLabelText('Текст вакансии'), 'Привет');
    await user.click(within(dialog).getByRole('button', { name: 'Разобрать' }));
    await expect(
      within(dialog).findByText(/Это не похоже на вакансию/),
    ).resolves.toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText('Текст вакансии'));
    await user.type(within(dialog).getByLabelText('Текст вакансии'), 'https://hh.ru/vacancy/123');
    await user.click(within(dialog).getByRole('button', { name: 'Разобрать' }));
    await expect(
      within(dialog).findByText(/По ссылке Callback пока не читает/),
    ).resolves.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Вставить текст' })).toBeInTheDocument();
  });

  it('points to an existing vacancy on a duplicate', async () => {
    const { user, router } = await renderApp('/vacancies?add=true');
    const existing = db.vacancies.find((v) => v.text === TEXT)!;
    const dialog = await screen.findByRole('dialog', { name: 'Добавить вакансию' });
    await user.click(within(dialog).getByLabelText('Текст вакансии'));
    await user.paste(TEXT);
    await user.click(within(dialog).getByRole('button', { name: 'Разобрать' }));
    await expect(
      within(dialog).findByText('Эта вакансия уже есть в Callback.'),
    ).resolves.toBeInTheDocument();
    await user.click(within(dialog).getByRole('link', { name: 'Открыть' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/vacancies/${existing.id}`));
  });

  it('hides a vacancy from the list', async () => {
    const { user } = await renderApp('/vacancies');
    await screen.findAllByRole('listitem');
    await user.click(screen.getByRole('button', { name: 'Ещё: Junior BI-аналитик' }));
    const menu = screen
      .getAllByRole('menu', { hidden: true })
      .find((m) => m.getAttribute('aria-label') === 'Ещё: Junior BI-аналитик')!;
    await user.click(
      within(menu).getByRole('menuitem', { name: 'Убрать из списка', hidden: true }),
    );
    await expect(
      screen.findByText('Junior BI-аналитик: убрали из списка'),
    ).resolves.toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getAllByRole('listitem').some((x) => x.textContent?.includes('Junior BI-аналитик')),
      ).toBe(false),
    );
  });
});
