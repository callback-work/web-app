import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { db } from '@/shared/api/db';
import { daysAgo, goTo, openAt, resetData, section, seedApps } from '@/features/tracker/testkit';
import { finishStore } from '../model/finish';

async function openFinish(company?: string) {
  const r = await openAt('/tracker');
  await seedApps([
    {
      company: 'Пиксель',
      title: 'UX',
      source: 'hh',
      status: 'sent',
      sentAt: daysAgo(30),
      patch: {
        status: 'offer',
        history: [
          { status: 'sent', at: daysAgo(30), source: 'manual' },
          { status: 'interview', at: daysAgo(20), source: 'mail' },
          { status: 'offer', at: daysAgo(5), source: 'mail' },
        ],
      },
    },
    {
      company: 'Бета',
      title: 'Аналитик',
      source: 'hh',
      status: 'sent',
      sentAt: daysAgo(14),
      patch: {
        status: 'interview',
        history: [
          { status: 'sent', at: daysAgo(14), source: 'manual' },
          { status: 'interview', at: daysAgo(3), source: 'manual' },
        ],
      },
    },
    { company: 'Гамма', title: 'Аналитик', source: 'site', status: 'sent', sentAt: daysAgo(10) },
    {
      company: 'Сохранённая',
      title: 'x',
      source: 'site',
      status: 'sent',
      sentAt: daysAgo(1),
      patch: { status: 'saved', history: [{ status: 'saved', at: daysAgo(1), source: 'manual' }] },
    },
  ]);
  await r.client.invalidateQueries();
  await goTo(r, '/finish', company ? { company } : {});
  await screen.findByRole('heading', { level: 1, name: 'Поиск завершён' });
  return r;
}

const kpi = (title: string) =>
  within(
    screen.getByRole('heading', { level: 2, name: title }).closest('section') as HTMLElement,
  ).getByText(/^\d+$/).textContent;

beforeEach(async () => {
  finishStore.set({});
  await resetData();
});

describe('FinishPage', () => {
  it('sums up the search', async () => {
    await openFinish('Пиксель');
    expect(
      screen.getByText(/^Поздравляем с новой работой в компании Пиксель\. Поиск занял 4 недели/),
    ).toBeInTheDocument();
    expect([kpi('Откликов'), kpi('Ответов'), kpi('Собеседований'), kpi('Офферов')]).toStrictEqual([
      '3',
      '1',
      '2',
      '1',
    ]);
    expect(
      screen.getByText(
        'Для выводов мало данных: нужно хотя бы по 3 отклика в каждой группе. Цифры выше всё равно ваши.',
      ),
    ).toBeInTheDocument();
    const share = section('Поделиться');
    expect(within(share).getByText('Новая работа за 4 недели')).toBeInTheDocument();
    expect(within(share).getByText('3 отклика · 2 собеседования · 1 оффер')).toBeInTheDocument();
  });

  it('closes the search and reopens it', async () => {
    const { user } = await openFinish('Пиксель');
    await user.click(screen.getByRole('button', { name: 'Закрыть поиск' }));
    await expect(
      screen.findByText('Поиск закрыт, 4 отклика в архиве'),
    ).resolves.toBeInTheDocument();
    await waitFor(() => expect(db.applications.filter((a) => !a.archived)).toStrictEqual([]));
    expect(finishStore.get().done).toMatchObject({ company: 'Пиксель' });
    expect(screen.getByText(/^Поиск закрыт .*Напомним обновить резюме/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Вернуть отклики' }));
    await expect(screen.findByText('Отклики вернулись из архива')).resolves.toBeInTheDocument();
    await waitFor(() => expect(db.applications.filter((a) => a.archived)).toStrictEqual([]));
    expect(finishStore.get().done).toBeUndefined();
  });

  it('drafts polite declines for companies still in progress', async () => {
    const { user } = await openFinish('Пиксель');
    const last = section('Три дела напоследок');
    expect(within(last).getByText('Бета. Черновики вежливого отказа готовы')).toBeInTheDocument();
    await user.click(within(last).getByRole('button', { name: 'Открыть черновики' }));
    const list = await screen.findByRole('dialog', { name: 'Сообщить компаниям в процессе' });
    await user.click(within(list).getByText('Бета'));
    const letter = await screen.findByRole('dialog', { name: 'Сообщить компаниям в процессе' });
    await waitFor(() =>
      expect(within(letter).getByLabelText<HTMLTextAreaElement>('Письмо').value).toContain(
        'на вакансию Аналитик. Я принял предложение другой компании',
      ),
    );
  });

  it('copies the share text', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    const { user } = await openFinish();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await user.click(
      within(section('Поделиться')).getByRole('button', { name: 'Скопировать текст' }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringMatching(
        /^Новая работа за 4 недели\. 3 отклика · 2 собеседования · 1 оффер\. Помогал Callback, по ссылке месяц Pro: .*#\/welcome\?ref=/,
      ),
    );
  });

  it('shows the finished state on Today and starts a new search', async () => {
    const { user, router } = await openFinish('Пиксель');
    await user.click(screen.getByRole('button', { name: 'Закрыть поиск' }));
    await screen.findByText('Поиск закрыт, 4 отклика в архиве');
    await goTo({ router }, '/today');
    await expect(screen.findByText('Поиск завершён')).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Итоги поиска' })).toHaveAttribute(
      'href',
      expect.stringContaining('/finish'),
    );
    expect(screen.queryByRole('link', { name: 'Итоги недели' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Начать новый поиск' }));
    await waitFor(() => expect(finishStore.get().done).toBeUndefined());
    expect(db.applications.filter((a) => !a.archived)).toStrictEqual([]);
    await expect(screen.findByRole('button', { name: 'Пауза' })).resolves.toBeInTheDocument();
  });
});
