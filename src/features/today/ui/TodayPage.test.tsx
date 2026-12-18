import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within, waitFor, renderHook } from '@testing-library/react';
import { db } from '@/shared/api/db';
import {
  daysAgo,
  goTo,
  inDays,
  menuItem,
  openAt,
  resetData,
  section,
  seedApps,
  toastAction,
} from '@/features/tracker/testkit';
import { todayStore } from '../model/useToday';
import { resetAdviceTally, useAdviceTally } from '../model/weights';
import { endExperiment } from '../model/experiment';
import { finishStore } from '@/features/events/model/finish';

const MONDAY = new Date(2026, 11, 14, 12, 0);

async function openToday(seed: Parameters<typeof seedApps>[0] = []) {
  const r = await openAt('/week');
  await seedApps(seed);
  await goTo(r, '/today');
  await screen.findByRole('heading', { level: 1, name: 'Сегодня' });
  return r;
}

async function openSample() {
  localStorage.setItem('callback:space', 'sample');
  const r = await openAt('/today');
  await screen.findByRole('heading', { name: 'Дела на сегодня' });
  return r;
}

const taskTitles = () =>
  within(section('Дела на сегодня'))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('[data-text-style="label-lg"]')!.textContent);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(MONDAY);
  todayStore.set({ hidden: {} });
  finishStore.set({});
  resetAdviceTally();
  endExperiment('notYet');
  await resetData();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('TodayPage', () => {
  it('shows first steps for a new user', async () => {
    await openToday();
    const heading = await screen.findByRole('heading', { name: 'С чего начать' });
    const start = heading.closest('section') as HTMLElement;
    expect(
      within(start)
        .getAllByRole('heading', { level: 2 })
        .slice(1)
        .map((h) => h.textContent),
    ).toStrictEqual(['Подключите почту', 'Добавьте резюме', 'Первая вакансия']);
    expect(within(start).getByRole('link', { name: 'Подключить почту' })).toHaveAttribute(
      'href',
      '/#/mail/connect',
    );
    expect(screen.queryByRole('heading', { name: 'Дела на сегодня' })).not.toBeInTheDocument();
  });

  it('says the day is done when nothing needs attention', async () => {
    await openToday([
      { company: 'Альфа', title: 'Аналитик', source: 'hh', status: 'sent', sentAt: daysAgo(1) },
    ]);
    await expect(screen.findByText('На сегодня всё')).resolves.toBeInTheDocument();
    expect(
      within(section('Что произошло')).getByText('За последние дни новостей нет.'),
    ).toBeInTheDocument();
    const week = section('Эта неделя');
    expect(within(week).getByText('из 6 откликов по плану')).toBeInTheDocument();
  });

  it('lists the most urgent tasks from the sample', async () => {
    await openSample();
    expect(taskTitles()).toStrictEqual([
      'Выбрать время собеседования',
      'Сдать тестовое',
      'Проверить письмо',
    ]);
    expect(
      screen.getByRole('region', { name: 'Финтех Плюс приглашает на собеседование' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Медиагруппа Восход ответила отказом. Причина не указана.'),
    ).toBeInTheDocument();
    expect(
      within(section('Что произошло')).getByRole('link', { name: 'Финтех Плюс' }),
    ).toBeInTheDocument();
  });

  it('snoozes a task with undo', async () => {
    const { user } = await openSample();
    await user.click(screen.getByRole('button', { name: 'Ещё: Сдать тестовое' }));
    await user.click(menuItem('Ещё: Сдать тестовое', 'Отложить на завтра'));
    const undo = await toastAction('Отложили на завтра', 'Отменить');
    await waitFor(() =>
      expect(taskTitles()).toStrictEqual([
        'Выбрать время собеседования',
        'Проверить письмо',
        'Подготовиться к собеседованию',
      ]),
    );
    await user.click(undo);
    await waitFor(() => expect(taskTitles()).toContain('Сдать тестовое'));
  });

  it('dismisses a task for today', async () => {
    const { user } = await openSample();
    await user.click(screen.getByRole('button', { name: 'Ещё: Проверить письмо' }));
    await user.click(menuItem('Ещё: Проверить письмо', 'Не подходит'));
    await screen.findByText('Убрали из дел на сегодня');
    await waitFor(() => expect(taskTitles()).not.toContain('Проверить письмо'));
    expect(todayStore.get().hidden[MONDAY.toISOString().slice(0, 10)]).toStrictEqual(['vostok']);
  });

  it('opens the reply letter for a time choice task', async () => {
    const { user } = await openSample();
    const row = within(section('Дела на сегодня')).getAllByRole('listitem')[0];
    await user.click(within(row).getByRole('button', { name: 'Ответить' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ответить про время' });
    expect(within(dialog).getByLabelText<HTMLTextAreaElement>('Письмо').value).toMatch(
      /^Здравствуйте, Анна!/,
    );
  });

  it('pauses the search and resumes it', async () => {
    const { user, router } = await openSample();
    await user.click(screen.getByRole('button', { name: 'Пауза' }));
    const dialog = await screen.findByRole('dialog', { name: 'Пауза поиска' });
    expect(router.state.location.search).toMatchObject({ pause: true });
    await user.click(within(dialog).getByRole('button', { name: 'Поставить паузу' }));
    await screen.findByText(/^Поиск на паузе до \d+ декабря$/);
    await expect(
      screen.findByText(
        'Поиск на паузе до 28 декабря. Собеседования, сроки и статусы работают как обычно.',
      ),
    ).resolves.toBeInTheDocument();
    expect(taskTitles()).toStrictEqual([
      'Выбрать время собеседования',
      'Сдать тестовое',
      'Подготовиться к собеседованию',
    ]);
    expect(
      screen.queryByText('Медиагруппа Восход ответила отказом. Причина не указана.'),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Вернуться к поиску' }));
    await screen.findByText('Пауза снята');
    expect(todayStore.get().pausedUntil).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Пауза' })).toBeInTheDocument();
  });

  it('shows navigator advice and records when it is followed', async () => {
    const { user, router } = await openToday([
      {
        company: 'Альфа',
        title: 'Аналитик',
        source: 'hh',
        status: 'sent',
        sentAt: daysAgo(10),
        patch: { quiet: true },
      },
    ]);
    const tasks = await screen.findByRole('heading', { name: 'Дела на сегодня' });
    const row = within(tasks.closest('section')!).getAllByRole('listitem')[0];
    expect(within(row).getByText('Вернуться к поиску')).toBeInTheDocument();
    expect(within(row).getByText('Штурман · ничего не происходило 10 дней')).toBeInTheDocument();
    await user.click(within(row).getByRole('link', { name: 'Открыть свежие' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/vacancies'));
    expect(renderHook(() => useAdviceTally()).result.current.stall).toMatchObject({ done: 1 });
  });

  it('shows an upcoming interview banner with a prep link', async () => {
    await openToday([
      {
        company: 'Пиксель',
        title: 'UX',
        source: 'hh',
        status: 'sent',
        sentAt: daysAgo(3),
        patch: {
          status: 'interview',
          next: { kind: 'prepare' },
          interview: { at: inDays(2), link: 'https://zoom.us/j/1' },
        },
      },
    ]);
    const banner = await screen.findByRole('region', { name: 'Собеседование в компании Пиксель' });
    expect(within(banner).getByText('Онлайн, Zoom')).toBeInTheDocument();
    expect(
      within(banner).getByRole('button', { name: 'Добавить в календарь' }),
    ).toBeInTheDocument();
    expect(taskTitles()).toStrictEqual(['Подготовиться к собеседованию']);
    expect(db.applications).toHaveLength(1);
  });
});
