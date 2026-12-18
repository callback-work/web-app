import { describe, it, expect, beforeEach } from 'vitest';
import { act, screen, within, waitFor } from '@testing-library/react';
import { setDemo } from '@/shared/lib/demo';
import { profileStore } from '@/features/profile/model/store';
import type { Application } from '@/shared/model/types';
import {
  daysAgo,
  goTo,
  inDays,
  openAt,
  resetData,
  section,
  seedApps,
} from '@/features/tracker/testkit';
import { debriefStore } from '../model/debrief';

async function openPrep(patch: Partial<Application>, search?: Record<string, unknown>) {
  const r = await openAt('/tracker');
  const [a] = await seedApps([
    {
      company: 'Пиксель',
      title: 'UX-исследователь',
      source: 'hh',
      status: 'sent',
      sentAt: daysAgo(9),
      patch,
    },
  ]);
  await r.client.invalidateQueries();
  await goTo(r, `/prep/${a.id}`, search);
  await screen.findByRole('heading', { level: 1, name: 'Подготовка к собеседованию' });
  return { ...r, id: a.id };
}

beforeEach(async () => {
  setDemo({ plan: 'pro' });
  debriefStore.set({ list: [] });
  profileStore.set((p) => ({
    ...p,
    salary: 150_000,
    salaryTo: undefined,
    format: 'remote',
    cities: 'Москва',
  }));
  await resetData();
});

describe('PrepPage', () => {
  it('shows not found for an unknown application', async () => {
    await openAt('/prep/nope');
    await expect(screen.findByText('Отклик не найден')).resolves.toBeInTheDocument();
  });

  it('is a Pro feature', async () => {
    setDemo({ plan: 'free' });
    await openPrep({ status: 'interview', interview: { at: inDays(2) } });
    expect(screen.getByText('Это в Pro')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Собеседование' })).not.toBeInTheDocument();
  });

  it('opens the recruiter call tab for an invitation without a date', async () => {
    await openPrep({ status: 'invited' });
    expect(screen.getByRole('tab', { name: 'Звонок рекрутера' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const call = section('Что спросит рекрутер');
    await expect(within(call).findByText('Зарплатные ожидания')).resolves.toBeInTheDocument();
    expect(
      within(call).getByText(
        /^Из профиля поиска: от 150\s000\s₽\. Назовите вилку уверенно и одной фразой\.$/,
      ),
    ).toBeInTheDocument();
    expect(within(call).getByText('Из профиля поиска: удалённо, Москва.')).toBeInTheDocument();
  });

  it('prepares for an upcoming interview with past hard spots', async () => {
    debriefStore.set({
      list: [
        {
          appId: 'other',
          company: 'Бета',
          at: daysAgo(10),
          how: 'bad',
          asked: 'SQL',
          stuck: 'Оконные функции',
          next: '',
        },
      ],
    });
    const { user } = await openPrep({
      status: 'interview',
      next: { kind: 'prepare' },
      interview: { at: inDays(2) },
    });
    expect(screen.getByRole('tab', { name: 'Собеседование' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(
      screen.findByText(
        'Вакансии этого отклика нет в Callback, поэтому пробелы не посчитать. Перечитайте требования в письме или на сайте.',
      ),
    ).resolves.toBeInTheDocument();
    const ask = section('О чём спросят');
    expect(within(ask).getByText('Оконные функции')).toBeInTheDocument();
    expect(
      within(ask).getByText(
        'На собеседовании в Бета здесь было сложно. Подготовьте ответ заранее.',
      ),
    ).toBeInTheDocument();
    const plan = section('План на 15 минут');
    await user.click(within(plan).getByRole('button', { name: 'Готово: Пройти пробелы' }));
    expect(
      within(plan).getByRole('button', { name: 'Готово: Подготовить 2 вопроса компании' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Отметить готовым' }));
    await expect(screen.findByText('Готово')).resolves.toBeInTheDocument();
    expect(within(plan).queryByRole('button')).not.toBeInTheDocument();
  });

  it('autosaves a full debrief after the interview', async () => {
    const { user, id } = await openPrep({ status: 'interview', interview: { at: daysAgo(1) } });
    expect(screen.getByRole('tab', { name: 'Разбор после' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const after = section('Как прошло');
    expect(within(after).getByText('Сначала отметьте, о чём спрашивали.')).toBeInTheDocument();
    await user.click(within(after).getByRole('radio', { name: 'Плохо' }));
    await user.click(within(after).getByRole('button', { name: 'SQL' }));
    const stuck = within(after).getByRole('group', { name: 'Где было сложно?' });
    await user.click(within(stuck).getByRole('button', { name: 'SQL' }));
    await user.type(within(after).getByLabelText('Что подготовить к следующему разу'), 'JOIN');
    expect(within(after).getByText('Сохраняется само в карьерной памяти')).toBeInTheDocument();
    await waitFor(
      () =>
        expect(debriefStore.get().list[0]).toMatchObject({
          appId: id,
          how: 'bad',
          asked: 'SQL',
          stuck: 'SQL',
          next: 'JOIN',
        }),
      { timeout: 2000 },
    );
    expect(
      within(section('Прошлые разборы')).getByText(
        'Пока ни одного. После первого собеседования здесь появятся места, где было сложно.',
      ),
    ).toBeInTheDocument();
  });

  it('lists other debriefs in the memory card and switches tabs', async () => {
    const { user, router } = await openPrep(
      { status: 'interview', interview: { at: daysAgo(1) } },
      { tab: 'after' },
    );
    act(() =>
      debriefStore.set({
        list: [
          {
            appId: 'x',
            company: 'Бета',
            at: daysAgo(10),
            how: 'good',
            asked: '',
            stuck: 'Кейс\nSQL',
            next: '',
          },
        ],
      }),
    );
    const memory = section('Прошлые разборы');
    expect(within(memory).getByText('Было сложно: Кейс и SQL')).toBeInTheDocument();
    expect(within(memory).getByText('Хорошо')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Звонок рекрутера' }));
    await waitFor(() => expect(router.state.location.search).toMatchObject({ tab: 'call' }));
  });
});
