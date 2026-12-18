import { describe, it, expect, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { db } from '@/shared/api/db';
import { trackerApi } from '../api/tracker.api';
import { daysAgo, menuItem, openAt, resetData, section as card, toastAction } from '../testkit';

async function openTracker(
  path = '/tracker',
  seed: Array<Parameters<typeof trackerApi.add>[0]> = [],
) {
  const r = await openAt(path);
  for (const a of seed) {
    await trackerApi.add(a);
  }
  await r.client.invalidateQueries();
  return r;
}

const seed = [
  {
    company: 'Альфа',
    title: 'Аналитик',
    source: 'hh' as const,
    status: 'sent' as const,
    sentAt: daysAgo(1),
  },
  {
    company: 'Бета',
    title: 'Разработчик',
    source: 'site' as const,
    status: 'viewed' as const,
    sentAt: daysAgo(2),
  },
];

beforeEach(async () => {
  await resetData();
});

describe('TrackerPage', () => {
  it('shows the empty state for a new user', async () => {
    await openTracker();
    await expect(screen.findByText('Здесь появятся ваши отклики')).resolves.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Активные' })).toHaveAttribute('aria-selected', 'true');
  });

  it('adds an application by hand', async () => {
    const { user, router } = await openTracker();
    await screen.findByText('Здесь появятся ваши отклики');
    await user.click(screen.getAllByRole('button', { name: 'Добавить отклик' })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Добавить отклик' });
    expect(router.state.location.search).toMatchObject({ add: true });
    await user.type(within(dialog).getByLabelText('Компания'), 'Студия Пиксель');
    await user.type(within(dialog).getByLabelText('Вакансия'), 'Junior UX');
    await user.click(within(dialog).getByRole('button', { name: 'Добавить' }));
    await expect(screen.findByText('Отклик добавлен')).resolves.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Добавить отклик' })).not.toBeInTheDocument(),
    );
    const waiting = await screen.findByRole('heading', { name: 'Ждут ответа' });
    expect(
      within(waiting.closest('section')!).getByRole('link', { name: 'Студия Пиксель' }),
    ).toHaveAttribute('href', expect.stringContaining('/tracker/'));
    expect(db.applications[0]).toMatchObject({
      company: 'Студия Пиксель',
      title: 'Junior UX',
      status: 'sent',
      archived: false,
    });
  });

  it('requires company and position', async () => {
    const { user } = await openTracker('/tracker?add=true');
    const dialog = await screen.findByRole('dialog', { name: 'Добавить отклик' });
    await user.click(within(dialog).getByRole('button', { name: 'Добавить' }));
    expect(within(dialog).getAllByText('Заполните компанию и вакансию').length).toBeGreaterThan(0);
    expect(db.applications).toHaveLength(0);
  });

  it('fills the form from an hh link', async () => {
    const { user } = await openTracker('/tracker?add=true');
    const dialog = await screen.findByRole('dialog', { name: 'Добавить отклик' });
    await user.type(
      within(dialog).getByLabelText('Ссылка на вакансию'),
      'https://hh.ru/vacancy/123',
    );
    expect(within(dialog).getByLabelText('Компания')).toHaveValue('Облачные системы');
    expect(within(dialog).getByLabelText('Вакансия')).toHaveValue('Junior Data Analyst');
    expect(
      within(dialog).getByText('Нашли вакансию по ссылке. Проверьте, всё ли верно.'),
    ).toBeInTheDocument();
  });

  it('groups applications and filters them by search', async () => {
    const { user } = await openTracker('/tracker', seed);
    await expect(screen.findByRole('link', { name: 'Альфа' })).resolves.toBeInTheDocument();
    expect(
      within(card('Ждут ответа'))
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toStrictEqual(['Альфа', 'Бета']);
    const search = screen.getByRole('searchbox', { name: 'Найти по компании или вакансии' });
    await user.type(search, 'разраб');
    expect(screen.queryByRole('link', { name: 'Альфа' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Бета' })).toBeInTheDocument();
    await user.clear(search);
    await user.type(search, 'гамма');
    expect(screen.getByText('Ничего не нашли')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Сбросить поиск' }));
    expect(search).toHaveValue('');
    expect(screen.getByRole('link', { name: 'Альфа' })).toBeInTheDocument();
  });

  it('archives from the row menu, shows it in the archive and undoes', async () => {
    const { user } = await openTracker('/tracker', seed);
    await user.click(await screen.findByRole('button', { name: 'Ещё: Альфа' }));
    await user.click(menuItem('Ещё: Альфа', 'В архив'));
    const undo = await toastAction('Альфа: в архиве', 'Отменить');
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Альфа' })).not.toBeInTheDocument(),
    );
    await user.click(screen.getByRole('tab', { name: 'Архив' }));
    await expect(screen.findByRole('link', { name: /Альфа/ })).resolves.toBeInTheDocument();
    await user.click(undo);
    await waitFor(() =>
      expect(db.applications.find((a) => a.company === 'Альфа')!.archived).toBe(false),
    );
  });

  it('shows the empty archive', async () => {
    await openTracker('/tracker?tab=archive', seed);
    await expect(screen.findByText('Архив пуст')).resolves.toBeInTheDocument();
  });

  it('changes status from the row menu', async () => {
    const { user } = await openTracker('/tracker', seed);
    await user.click(await screen.findByRole('button', { name: 'Ещё: Альфа' }));
    await user.click(menuItem('Ещё: Альфа', 'Сменить статус'));
    const dialog = await screen.findByRole('dialog', { name: 'Сменить статус' });
    expect(within(dialog).getByText('Альфа · Аналитик')).toBeInTheDocument();
    expect(
      within(within(dialog).getByRole('radiogroup', { name: 'Новый статус' }))
        .getAllByRole('radio')
        .map((r) => r.closest('label')!.textContent),
    ).toStrictEqual(['Просмотрен', 'Тестовое', 'Пригласили', 'Собеседование', 'Оффер', 'Отказ']);
    await user.click(within(dialog).getByRole('radio', { name: 'Пригласили' }));
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
    await expect(screen.findByText('Новый статус')).resolves.toBeInTheDocument();
    await waitFor(() =>
      expect(db.applications.find((a) => a.company === 'Альфа')!.status).toBe('invited'),
    );
  });

  it('removes from the row menu and restores on undo', async () => {
    const { user } = await openTracker('/tracker', seed);
    await user.click(await screen.findByRole('button', { name: 'Ещё: Бета' }));
    await user.click(menuItem('Ещё: Бета', 'Удалить'));
    const undo = await toastAction('Бета: отклик удалён', 'Отменить');
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Бета' })).not.toBeInTheDocument(),
    );
    expect(db.applications.map((a) => a.company)).toStrictEqual(['Альфа']);
    await user.click(undo);
    await expect(screen.findByRole('link', { name: 'Бета' })).resolves.toBeInTheDocument();
  });

  it('shows the sample space with attention items first', async () => {
    localStorage.setItem('callback:space', 'sample');
    await openAt('/tracker');
    await screen.findByRole('link', { name: 'Финтех Плюс' });
    expect(
      within(card('Требует внимания'))
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toStrictEqual(['Финтех Плюс', 'Медиагруппа Восход', 'Облачные системы']);
    expect(
      within(card('Собеседования')).getByRole('link', { name: 'Студия Пиксель' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Junior Frontend · Подтвердить, что это отказ')).toBeInTheDocument();
  });
});
