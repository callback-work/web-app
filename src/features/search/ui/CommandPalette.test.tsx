import { describe, it, expect, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { openAt, resetData } from '@/features/tracker/testkit';

async function openPalette() {
  localStorage.setItem('callback:space', 'sample');
  const r = await openAt('/today');
  await screen.findByRole('heading', { name: 'Дела на сегодня' });
  await r.user.keyboard('{Control>}k{/Control}');
  const dialog = await screen.findByRole('dialog', { name: 'Поиск и команды' });
  return {
    ...r,
    dialog,
    input: within(dialog).getByRole('combobox', { name: 'Компания, вакансия или команда' }),
  };
}

const options = (dialog: HTMLElement) =>
  within(dialog)
    .queryAllByRole('option')
    .map((o) => o.textContent);

beforeEach(async () => {
  await resetData();
});

describe('CommandPalette', () => {
  it('opens with Ctrl+K and lists actions and sections', async () => {
    const { dialog } = await openPalette();
    const list = options(dialog);
    expect(list).toHaveLength(12);
    expect(list.slice(0, 3)).toStrictEqual([
      'Добавить вакансию',
      'Добавить отклик',
      'Добавить резюме',
    ]);
    expect(within(dialog).getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getByText('12 результатов')).toBeInTheDocument();
  });

  it('finds an application and opens it with the keyboard', async () => {
    const { user, input, dialog, router } = await openPalette();
    await user.type(input, 'финтех');
    expect(options(dialog)).toStrictEqual([
      'Финтех Плюс',
      'Финтех Плюс · Junior Product AnalystПригласили',
      expect.stringMatching(/^Финтех Плюс: /),
    ]);
    await user.keyboard('{ArrowDown}');
    expect(within(dialog).getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      within(dialog).getAllByRole('option')[1].id,
    );
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowDown}{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/tracker/fintech'));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Поиск и команды' })).not.toBeInTheDocument(),
    );
  });

  it('runs an action by click', async () => {
    const { user, input, dialog, router } = await openPalette();
    await user.type(input, 'пауз');
    await user.click(within(dialog).getByRole('option', { name: 'Поставить поиск на паузу' }));
    await waitFor(() => expect(router.state.location.search).toMatchObject({ pause: true }));
    await expect(
      screen.findByRole('dialog', { name: 'Пауза поиска' }),
    ).resolves.toBeInTheDocument();
  });

  it('offers to add a vacancy when nothing matches', async () => {
    const { user, input, dialog } = await openPalette();
    await user.type(input, 'нет такого');
    expect(options(dialog)).toStrictEqual([]);
    expect(within(dialog).getByText('Ничего не нашли')).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'По запросу «нет такого» нет откликов, вакансий и команд. Можно добавить вакансию по ссылке.',
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Добавить вакансию' })).toHaveAttribute(
      'href',
      expect.stringContaining('/vacancies?add=true'),
    );
  });

  it('opens from the sidebar search button', async () => {
    localStorage.setItem('callback:space', 'sample');
    const { user } = await openAt('/tracker');
    await user.click(await screen.findByRole('button', { name: /^Поиск/ }));
    await expect(
      screen.findByRole('dialog', { name: 'Поиск и команды' }),
    ).resolves.toBeInTheDocument();
  });
});
