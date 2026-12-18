import { describe, it, expect, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';

const row = (title: string) =>
  screen
    .getAllByRole('listitem')
    .find(
      (x) => within(x).queryByText(title, { selector: '*' }) && x.textContent?.startsWith(title),
    )!;

async function pick(user: { click: (el: Element) => Promise<void> }, title: string, item: string) {
  await user.click(within(row(title)).getByRole('button', { name: `Ещё: ${title}` }));
  const menu = screen
    .getAllByRole('menu', { hidden: true })
    .find((m) => m.getAttribute('aria-label') === `Ещё: ${title}`)!;
  await user.click(within(menu).getByRole('menuitem', { name: item, hidden: true }));
}

beforeEach(() => window.localStorage.setItem('callback:space', 'sample'));

describe('ResumesPage', () => {
  it('lists sample resumes with the main one marked', async () => {
    await renderApp('/resumes');
    await screen.findByText('Продуктовый аналитик');
    expect(within(row('Аналитик данных')).getByText('Основа')).toBeInTheDocument();
    expect(within(row('Продуктовый аналитик')).queryByText('Основа')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Адаптация под международный рынок' }),
    ).toBeInTheDocument();
  });

  it('makes another resume the main one', async () => {
    const { user } = await renderApp('/resumes');
    await screen.findByText('Продуктовый аналитик');
    await pick(user, 'Продуктовый аналитик', 'Сделать основой');
    expect(await screen.findByText('Продуктовый аналитик теперь основа')).toBeInTheDocument();
    await waitFor(() =>
      expect(within(row('Продуктовый аналитик')).getByText('Основа')).toBeInTheDocument(),
    );
    expect(within(row('Аналитик данных')).queryByText('Основа')).not.toBeInTheDocument();
  });

  it('copies and removes a resume with undo', async () => {
    const { user } = await renderApp('/resumes');
    await screen.findByText('Продуктовый аналитик');
    await pick(user, 'Продуктовый аналитик', 'Сделать копию');
    expect(await screen.findByText('Продуктовый аналитик (копия)')).toBeInTheDocument();
    await pick(user, 'Продуктовый аналитик (копия)', 'Удалить');
    await waitFor(() =>
      expect(
        screen.queryByText('Продуктовый аналитик (копия)', { selector: 'li *, [role=listitem] *' }),
      ).not.toBeInTheDocument(),
    );
    expect(await screen.findByText('Продуктовый аналитик (копия): удалено')).toBeInTheDocument();
    await user.click(screen.getByText('Отменить'));
    expect(
      await screen.findByText('Продуктовый аналитик (копия)', { selector: '[role=listitem] *' }),
    ).toBeInTheDocument();
  });

  it('opens a resume for review', async () => {
    const { user, router } = await renderApp('/resumes');
    await user.click(
      within(await waitFor(() => row('Аналитик данных'))).getByRole('link', { name: 'Открыть' }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/resumes/r-main'));
    expect(
      await screen.findByRole('heading', { name: 'Проверьте разбор резюме' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'О чём спросят на собеседовании' }),
    ).toBeInTheDocument();
  });
});
