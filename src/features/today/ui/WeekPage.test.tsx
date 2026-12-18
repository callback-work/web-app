import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { setDemo } from '@/shared/lib/demo';
import { profileStore } from '@/features/profile/model/store';
import type { AppStatus } from '@/shared/model/types';
import {
  daysAgo,
  goTo,
  inDays,
  openAt,
  resetData,
  section,
  seedApps,
} from '@/features/tracker/testkit';
import { todayStore } from '../model/useToday';
import { endExperiment, startExperiment } from '../model/experiment';
import { recordAdvice, resetAdviceTally } from '../model/weights';

const WEDNESDAY = new Date(2026, 11, 16, 12, 0);

async function openWeek(seed: Parameters<typeof seedApps>[0] = []) {
  const r = await openAt('/tracker');
  await seedApps(seed);
  await goTo(r, '/week');
  await screen.findByRole('heading', { level: 1, name: 'Итоги недели' });
  return r;
}

const sent = (company: string, days: number, path: AppStatus[] = [], extra = {}) => ({
  company,
  title: 'Аналитик',
  source: 'hh' as const,
  status: 'sent' as const,
  sentAt: daysAgo(days),
  patch:
    path.length > 0
      ? {
          status: path.at(-1)!,
          history: [
            { status: 'sent' as const, at: daysAgo(days), source: 'manual' as const },
            ...path.map((status) => ({ status, at: daysAgo(days - 0.5), source: 'mail' as const })),
          ],
          ...extra,
        }
      : extra,
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(WEDNESDAY);
  setDemo({ plan: 'pro' });
  todayStore.set({ hidden: {} });
  profileStore.set((p) => ({ ...p, pace: 'normal', until: undefined }));
  resetAdviceTally();
  endExperiment('notYet');
  await resetData();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('WeekPage', () => {
  it('is a Pro feature', async () => {
    setDemo({ plan: 'free' });
    await openWeek([sent('Альфа', 1)]);
    expect(screen.getByText('Это в Pro')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Принять план' })).not.toBeInTheDocument();
  });

  it('shows the empty week', async () => {
    await openWeek([sent('Старый', 10)]);
    expect(screen.getByText('На этой неделе откликов не было')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Поставить паузу' })).toHaveAttribute(
      'href',
      '/#/today?pause=true',
    );
    expect(screen.getByText('С 14 декабря по 16 декабря')).toBeInTheDocument();
  });

  it('sums up the week and plans the next one', async () => {
    await openWeek([
      sent('Альфа', 2, ['viewed']),
      sent('Бета', 1, ['invited'], { interview: { at: new Date(2026, 11, 23, 15).toISOString() } }),
      sent('Гамма', 0.5, ['rejected'], { archived: true }),
    ]);
    expect(within(section('Отклики')).getByText('3')).toBeInTheDocument();
    expect(within(section('Отклики')).getByText('план был 6')).toBeInTheDocument();
    expect(
      within(section('Ответы')).getByText('Приглашений: 1, просмотров: 1'),
    ).toBeInTheDocument();
    expect(within(section('Отказы')).getByText('1')).toBeInTheDocument();
    expect(
      within(section('Вывод')).getByText(
        'Откликов меньше плана: 3 из 6. За неделю пришло ответов: 3. Собеседований на следующей неделе: 1, поэтому в эти дни откликов нет.',
      ),
    ).toBeInTheDocument();
    expect(
      within(section('Вывод')).getByText(
        'Мало данных для точной воронки: нужно хотя бы 20 откликов, сейчас 3.',
      ),
    ).toBeInTheDocument();
    const plan = within(section('План на неделю'))
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(plan).toStrictEqual([
      'Пн, 21 дек.3 отклика',
      'Вт, 22 дек.Подготовка к собеседованию: Бета',
      'Ср, 23 дек.Собеседование: БетаСобеседование',
      'Чт, 24 дек.3 отклика',
      'Пт, 25 дек.Итоги и план',
    ]);
  });

  it('changes the pace and accepts the plan', async () => {
    const { user } = await openWeek([sent('Альфа', 1)]);
    const plan = section('План на неделю');
    await user.click(within(plan).getByRole('radio', { name: 'Спокойно, 3' }));
    await waitFor(() => expect(profileStore.get().pace).toBe('calm'));
    expect(
      within(plan)
        .getAllByRole('listitem')
        .map((li) => li.textContent.replace(/^.*?\.(?=\d|[А-Я])/, '')),
    ).toStrictEqual(['1 отклик', '1 отклик', '1 отклик', 'Без откликов', 'Итоги и план']);
    await user.click(screen.getByRole('button', { name: 'Принять план' }));
    await expect(screen.findByText('План на неделю принят')).resolves.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'План принят' })).toBeDisabled();
    await user.click(within(plan).getByRole('radio', { name: 'Много, 10' }));
    await expect(screen.findByRole('button', { name: 'Принять план' })).resolves.toBeEnabled();
  });

  it('diagnoses unseen resumes and runs a week-long experiment', async () => {
    const old = Array.from({ length: 6 }, (_, i) => sent(`Старый ${i}`, 10 + i));
    const { user } = await openWeek([...old, sent('Новый', 1)]);
    const nav = section('Штурман: где теряются отклики');
    expect(within(nav).getByText('Резюме не открывают')).toBeInTheDocument();
    expect(within(nav).getByText('Открыли 0 из 6 откликов старше недели.')).toBeInTheDocument();
    await user.click(within(nav).getByRole('button', { name: 'Попробовать неделю' }));
    await expect(screen.findByText('Эксперимент начат')).resolves.toBeInTheDocument();
    const exp = section('Эксперимент недели');
    expect(within(exp).getByText('Каждый отклик с резюме под вакансию')).toBeInTheDocument();
    expect(within(exp).getByText('День 1 из 7')).toBeInTheDocument();
    expect(within(nav).getByText('Идёт эксперимент')).toBeInTheDocument();
    await user.click(within(exp).getByRole('button', { name: 'Остановить' }));
    const idle = await screen.findByText('Сейчас эксперимента нет. Прошлые:');
    expect(within(idle.closest('section')!).getByText(/остановлен$/)).toBeInTheDocument();
  });

  it('shows the verdict of a finished experiment and keeps it', async () => {
    vi.setSystemTime(new Date(2026, 11, 2, 12));
    startExperiment('unseen');
    vi.setSystemTime(WEDNESDAY);
    const during = [
      sent('Во время 0', 13, ['viewed']),
      sent('Во время 1', 12, ['viewed']),
      sent('Во время 2', 11, ['viewed']),
      sent('Во время 3', 10, []),
    ];
    const { user } = await openWeek([...during, sent('Новый', 1)]);
    const exp = section('Эксперимент недели');
    expect(
      within(exp).getByText('Похоже, помогло: доля выросла заметно. Оставьте это привычкой.'),
    ).toBeInTheDocument();
    await user.click(within(exp).getByRole('button', { name: 'Оставить привычкой' }));
    await expect(screen.findByText('Итог сохранён')).resolves.toBeInTheDocument();
    expect(within(section('Эксперимент недели')).getByText(/помогло$/)).toBeInTheDocument();
  });

  it('notes tuned advice and resets it', async () => {
    for (let i = 0; i < 3; i += 1) {
      recordAdvice('few', 'skip');
    }
    const { user } = await openWeek([sent('Альфа', 1)]);
    const note = screen.getByText(
      'Вы несколько раз откладывали советы «про темп», Штурман пока показывает их реже.',
    );
    await user.click(
      within(note.closest('[role="status"]') as HTMLElement).getByRole('button', {
        name: 'Сбросить',
      }),
    );
    await expect(
      screen.findByText('Штурман снова показывает все советы'),
    ).resolves.toBeInTheDocument();
    expect(screen.queryByText(/откладывали советы/)).not.toBeInTheDocument();
  });

  it('counts down to the goal date', async () => {
    profileStore.set((p) => ({ ...p, until: inDays(20) }));
    await openWeek([sent('Альфа', 1)]);
    expect(
      within(section('Вывод')).getByText(/До цели, 5 января, осталось 3 недели\.$/),
    ).toBeInTheDocument();
  });
});
