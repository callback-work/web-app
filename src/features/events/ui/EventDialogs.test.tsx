import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { db } from '@/shared/api/db';
import type { Application } from '@/shared/model/types';
import {
  daysAgo,
  goTo,
  inDays,
  openAt,
  resetData,
  section,
  seedApps,
  toastAction,
} from '@/features/tracker/testkit';
import { debriefStore } from '../model/debrief';

async function openApp(patch: Partial<Application> = {}, company = 'Пиксель') {
  const r = await openAt('/tracker');
  const [a] = await seedApps([
    { company, title: 'UX-исследователь', source: 'hh', status: 'sent', sentAt: daysAgo(9), patch },
  ]);
  await r.client.invalidateQueries();
  await goTo(r, `/tracker/${a.id}`);
  await screen.findByRole('heading', { level: 1, name: company });
  return { ...r, id: a.id };
}

const stored = (id: string) => db.applications.find((a) => a.id === id)!;
const ddmmyyyy = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
};

beforeEach(async () => {
  debriefStore.set({ list: [] });
  await resetData();
});

describe('InvitedDialog', () => {
  it('requires a date', async () => {
    const { user, id } = await openApp();
    await user.click(
      within(section('Ждём ответа')).getByRole('button', { name: 'Пригласили на собеседование' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Пригласили на собеседование' });
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
    expect(within(dialog).getByText('Укажите дату')).toBeInTheDocument();
    expect(stored(id).status).toBe('sent');
  });

  it('records an interview that then shows up on Today', async () => {
    const { user, id, router } = await openApp();
    const day = inDays(3);
    await user.click(
      within(section('Ждём ответа')).getByRole('button', { name: 'Пригласили на собеседование' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Пригласили на собеседование' });
    await user.type(within(dialog).getByLabelText('Дата'), ddmmyyyy(day));
    await user.type(
      within(dialog).getByLabelText('Ссылка на встречу'),
      'https://telemost.yandex.ru/j/1',
    );
    await user.type(within(dialog).getByLabelText('Заметка'), 'Взять портфолио');
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
    await expect(screen.findByText('Напомним за день.')).resolves.toBeInTheDocument();
    await waitFor(() =>
      expect(stored(id)).toMatchObject({
        status: 'interview',
        next: { kind: 'prepare' },
        notes: 'Взять портфолио',
        interview: { link: 'https://telemost.yandex.ru/j/1' },
      }),
    );
    const at = new Date(stored(id).interview!.at!);
    expect([at.getDate(), at.getHours(), at.getMinutes()]).toStrictEqual([
      new Date(day).getDate(),
      15,
      0,
    ]);
    const banner = await screen.findByRole('region', { name: 'Собеседование в компании Пиксель' });
    expect(within(banner).getByText('Онлайн, Яндекс Телемост')).toBeInTheDocument();
    await goTo({ router }, '/today');
    const today = await screen.findByRole('region', { name: 'Собеседование в компании Пиксель' });
    expect(within(today).getByRole('link', { name: 'Подготовиться' })).toHaveAttribute(
      'href',
      `/#/prep/${id}`,
    );
    const tasks = section('Дела на сегодня');
    expect(within(tasks).getByText('Подготовиться к собеседованию')).toBeInTheDocument();
  });
});

describe('HowItWentDialog', () => {
  it('saves a short debrief after a past interview', async () => {
    const { user, id, router } = await openApp({
      status: 'interview',
      next: { kind: 'prepare' },
      interview: { at: daysAgo(1) },
      notes: 'Старое',
    });
    await user.click(
      within(section('Как прошло собеседование?')).getByRole('button', { name: 'Как прошло?' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Как прошло собеседование?' });
    const save = within(dialog).getByRole('button', { name: 'Сохранить' });
    expect(save).toBeDisabled();
    await user.click(within(dialog).getByRole('radio', { name: 'Хорошо' }));
    expect(within(dialog).getByText('Ждём следующий этап')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'SQL' }));
    await user.type(
      within(dialog).getByPlaceholderText('Своя тема, например «A/B-тесты»'),
      'Кейс про метрики{Enter}',
    );
    expect(within(dialog).getByRole('button', { name: 'Кейс про метрики' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(save);
    const full = await toastAction('Записали', 'Подробный разбор');
    expect(debriefStore.get().list[0]).toMatchObject({
      appId: id,
      company: 'Пиксель',
      how: 'good',
      asked: 'SQL\nКейс про метрики',
    });
    await waitFor(() => expect(stored(id).next).toStrictEqual({ kind: 'wait' }));
    expect(stored(id).notes).toMatch(/^Старое\n.* · Хорошо: SQL, Кейс про метрики$/);
    await user.click(full);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/prep/${id}`));
    expect(router.state.location.search).toMatchObject({ tab: 'after' });
  });
});

describe('ChooseTimeDialog', () => {
  it('picks a proposed time and moves to interview', async () => {
    const options = [inDays(4), inDays(5)];
    const { user, id } = await openApp({
      status: 'invited',
      next: { kind: 'choose_time' },
      interview: { options, contact: 'Анна' },
    });
    const card = section('Выберите время собеседования');
    expect(
      within(card).getByText('Анна предлагает два варианта. Выберите, и письмо откроется готовым.'),
    ).toBeInTheDocument();
    await user.click(within(card).getAllByRole('button')[1]);
    const dialog = await screen.findByRole('dialog', { name: 'Ответить про время' });
    expect(within(dialog).getByRole('radio', { checked: true }).closest('label')!.textContent).toBe(
      within(card).getAllByRole('button')[1].textContent,
    );
    expect(within(dialog).getByLabelText<HTMLTextAreaElement>('Письмо').value).toMatch(
      /^Здравствуйте, Анна!/,
    );
    await user.click(within(dialog).getByRole('button', { name: 'Открыть в почте' }));
    await waitFor(() =>
      expect(stored(id)).toMatchObject({
        status: 'interview',
        interview: { at: options[1] },
        next: { kind: 'prepare', due: options[1] },
      }),
    );
    expect(stored(id).history.at(-1)).toMatchObject({ status: 'interview', source: 'manual' });
  });
});

describe('SilenceDialog', () => {
  it('drafts a reminder and records it on send', async () => {
    const { user, id } = await openApp({ contact: 'hr@pixel.ru' });
    await user.click(
      within(section('Ждём ответа')).getByRole('button', { name: 'Напомнить о себе' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Напомнить о себе' });
    expect(
      within(dialog).getByText('Пиксель · UX-исследователь · 9 дней без ответа'),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Кому')).toHaveValue('hr@pixel.ru');
    expect(within(dialog).getByLabelText<HTMLTextAreaElement>('Письмо').value).toContain(
      'я откликнулся на вакансию UX-исследователь',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Открыть в почте' }));
    await waitFor(() => expect(stored(id).remindedAt).toBeDefined());
    expect(stored(id).next).toStrictEqual({ kind: 'wait' });
  });

  it('copies the letter and can mute reminders', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    const { user, id } = await openApp();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await user.click(
      within(section('Ждём ответа')).getByRole('button', { name: 'Напомнить о себе' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Напомнить о себе' });
    const body = within(dialog).getByLabelText('Письмо');
    await user.clear(body);
    await user.type(body, 'Мой текст');
    await user.click(within(dialog).getByRole('button', { name: 'Скопировать' }));
    expect(writeText).toHaveBeenCalledWith('Мой текст');
    await expect(screen.findByText('Текст письма скопирован')).resolves.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Не напоминать' }));
    await expect(
      screen.findByText('Больше не напоминаем про Пиксель'),
    ).resolves.toBeInTheDocument();
    await waitFor(() => expect(stored(id).quiet).toBe(true));
  });
});

describe('TestTaskBlock', () => {
  it('sets a missing deadline', async () => {
    const { user, id } = await openApp({ status: 'test_task', next: { kind: 'test' } });
    const card = section('Тестовое без срока');
    const due = inDays(4);
    await user.type(within(card).getByLabelText('Указать срок'), ddmmyyyy(due));
    await user.click(within(card).getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(stored(id).testTask?.due).toBeDefined());
    expect(new Date(stored(id).testTask!.due).getDate()).toBe(new Date(due).getDate());
    await expect(
      screen.findByRole('heading', { name: 'Тестовое задание' }),
    ).resolves.toBeInTheDocument();
  });

  it('marks the test task as done', async () => {
    const { user, id } = await openApp({
      status: 'test_task',
      next: { kind: 'test' },
      testTask: { due: inDays(2), brief: 'SQL и вывод' },
    });
    const card = section('Тестовое задание');
    expect(within(card).getByText(/^Осталось 2 дня\. SQL и вывод$/)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Помощь с тестовым' })).toHaveAttribute(
      'href',
      `/#/test/${id}`,
    );
    await user.click(within(card).getByRole('button', { name: 'Сдал тестовое' }));
    await screen.findByText('Отметили: тестовое сдано');
    await waitFor(() => expect(stored(id).next).toStrictEqual({ kind: 'wait' }));
  });

  it('skips the test task', async () => {
    const { user, id } = await openApp({
      status: 'test_task',
      next: { kind: 'test' },
      testTask: { due: inDays(2), brief: 'x' },
    });
    await user.click(
      within(section('Тестовое задание')).getByRole('button', { name: 'Не буду делать' }),
    );
    await waitFor(() =>
      expect(stored(id)).toMatchObject({ next: { kind: 'wait' }, testTask: undefined }),
    );
  });
});

describe('OfferBlock', () => {
  it('accepts an offer and opens the finish page', async () => {
    const { user, id, router, client } = await openApp({
      status: 'offer',
      next: { kind: 'offer' },
    });
    await seedApps([
      { company: 'Другая', title: 'x', source: 'hh', status: 'invited', sentAt: daysAgo(3) },
    ]);
    await client.invalidateQueries();
    const card = section('Пиксель прислала оффер');
    await expect(
      within(card).findByText('Ещё 1 в работе: Другая. Можно попросить время на ответ.'),
    ).resolves.toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Принять оффер' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/finish'));
    expect(router.state.location.search).toMatchObject({ company: 'Пиксель' });
    expect(stored(id)).toMatchObject({
      archived: true,
      archiveNote: 'Поздравляем! Отметили оффер принятым.',
    });
    await expect(
      screen.findByText('Поздравляем с новой работой в компании Пиксель', { exact: false }),
    ).resolves.toBeInTheDocument();
  });

  it('declines an offer', async () => {
    const { user, id } = await openApp({ status: 'offer', next: { kind: 'offer' } });
    await user.click(
      within(section('Пиксель прислала оффер')).getByRole('button', { name: 'Отказаться' }),
    );
    await screen.findByText('Вы отказались от оффера');
    await waitFor(() =>
      expect(stored(id)).toMatchObject({
        archived: true,
        archiveNote: 'Вы отказались от оффера. Отклик в архиве.',
      }),
    );
  });
});

describe('InterviewBanner', () => {
  it('downloads a calendar file for an upcoming interview', async () => {
    const created: Blob[] = [];
    Object.assign(URL, {
      createObjectURL: (b: Blob) => {
        created.push(b);
        return 'blob:x';
      },
      revokeObjectURL: () => {},
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { user } = await openApp({
      status: 'interview',
      next: { kind: 'prepare' },
      interview: { at: inDays(3), contact: 'Ольга' },
    });
    const banner = screen.getByRole('region', { name: 'Собеседование в компании Пиксель' });
    expect(within(banner).getByText('Ссылка на встречу в письме от Ольга')).toBeInTheDocument();
    await user.click(within(banner).getByRole('button', { name: 'Добавить в календарь' }));
    await expect(
      screen.findByText('Файл встречи скачан', { exact: false }),
    ).resolves.toBeInTheDocument();
    await expect(created[0].text()).resolves.toContain('SUMMARY:Собеседование в компании Пиксель');
  });
});
