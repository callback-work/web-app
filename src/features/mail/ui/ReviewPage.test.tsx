import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { db } from '@/shared/api/db';
import { correctionsStore } from '@/features/tracker/model/corrections';
import { reviewStore } from '../model/review';
import type { ReviewItem } from '../model/review';
import { mailStore } from '../model/store';
import { fakeExtension } from '../test/fakeExtension';
import type { FakeExtension } from '../test/fakeExtension';
import { stubPopover } from '../test/popover';

const item = (id: string, p: Partial<ReviewItem> = {}): ReviewItem => ({
  id,
  letterId: id,
  company: 'Альфа Лаб',
  role: 'Аналитик данных',
  from: 'hr@alfa.example',
  subject: 'Ваш отклик',
  date: '2026-12-01T10:00:00.000Z',
  quote: 'Мы получили ваш отклик и скоро ответим.',
  status: 'viewed',
  ...p,
});

let ext: FakeExtension | null = null;

beforeEach(() => {
  stubPopover();
  correctionsStore.set({ list: [] });
  mailStore.set({
    status: 'connected',
    address: 'test.person@example.com',
    lastCheck: '',
    history: 'done',
  });
});

afterEach(() => {
  ext?.stop();
  ext = null;
});

describe('ReviewPage', () => {
  it('says everything is checked when the queue is empty', async () => {
    reviewStore.set({ items: [] });
    await renderApp('/mail/review');
    await expect(screen.findByText('Все письма разобраны')).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Перейти к Сегодня' })).toBeInTheDocument();
  });

  it('confirms a reading and moves to the next letter', async () => {
    reviewStore.set({
      items: [
        item('r1'),
        item('r2', {
          company: 'Север',
          quote: 'К сожалению, мы не готовы продолжить.',
          status: 'rejected',
        }),
      ],
    });
    const { user } = await renderApp('/mail/review');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Проверьте письма' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('1 из 2')).toBeInTheDocument();
    expect(screen.getByText('Альфа Лаб')).toBeInTheDocument();
    expect(screen.getByText('Мы получили ваш отклик и скоро ответим.')).toBeInTheDocument();
    expect(screen.getByText('Ваш отклик')).toBeInTheDocument();
    expect(screen.getByText('Callback понял это как')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Верно' }));
    await expect(screen.findByText('2 из 2')).resolves.toBeInTheDocument();
    expect(screen.getByText('Север')).toBeInTheDocument();
    await expect(screen.findByText('Новый статус')).resolves.toBeInTheDocument();
    const app = db.applications.find((a) => a.company === 'Альфа Лаб');
    expect(app).toMatchObject({ status: 'viewed', title: 'Аналитик данных' });
    expect(app!.history.at(-1)).toMatchObject({ source: 'mail', checked: true, letterId: 'r1' });
    expect(correctionsStore.get().list).toStrictEqual([]);
    expect(reviewStore.get().items.map((x) => x.id)).toStrictEqual(['r2']);
  });

  it('sets another status and remembers the correction', async () => {
    reviewStore.set({ items: [item('s1', { company: 'Город Сервис', role: '' })] });
    const { user } = await renderApp('/mail/review');
    await user.click(await screen.findByRole('button', { name: 'Указать статус' }));
    const box = screen.getByRole('combobox', { name: 'Статус' });
    expect(box).toHaveTextContent('Просмотрен');
    await user.click(box);
    await user.click(screen.getByRole('option', { hidden: true, name: 'Пригласили' }));
    expect(screen.getByRole('combobox', { name: 'Статус' })).toHaveTextContent('Пригласили');
    await user.click(screen.getByRole('button', { name: 'Сохранить статус' }));
    await expect(screen.findByText('Все письма разобраны')).resolves.toBeInTheDocument();
    expect(correctionsStore.get().list).toStrictEqual([
      expect.objectContaining({
        company: 'Город Сервис',
        was: 'viewed',
        now: 'invited',
        quote: 'Мы получили ваш отклик и скоро ответим.',
        shared: false,
      }),
    ]);
    expect(db.applications.find((a) => a.company === 'Город Сервис')).toMatchObject({
      status: 'invited',
      title: 'Должность в письме не указана',
    });
  });

  it('drops a letter that is not about a job', async () => {
    reviewStore.set({
      items: [item('n1', { company: 'Пицца', quote: 'Скидка на пиццу для соискателей.' })],
    });
    const { user } = await renderApp('/mail/review');
    await user.click(await screen.findByRole('button', { name: 'Не про отклик' }));
    await expect(screen.findByText('Все письма разобраны')).resolves.toBeInTheDocument();
    expect(correctionsStore.get().list[0]).toMatchObject({
      company: 'Пицца',
      was: 'viewed',
      now: 'none',
    });
    expect(db.applications.find((a) => a.company === 'Пицца')).toBeUndefined();
  });

  it('applies a saved rule to the reading', async () => {
    correctionsStore.set({
      list: [
        {
          at: '2026-11-01T10:00:00.000Z',
          company: 'Альфа Лаб',
          was: 'viewed',
          now: 'test_task',
          quote: 'Мы получили ваш отклик и скоро ответим',
        },
      ],
    });
    reviewStore.set({ items: [item('u1')] });
    await renderApp('/mail/review');
    await expect(
      screen.findByText(/Прочитали по вашему правилу: похожее письмо вы поправили/),
    ).resolves.toBeInTheDocument();
    expect(screen.getAllByText('Тестовое').length).toBeGreaterThan(0);
  });

  it('opens the letter from the mailbox', async () => {
    ext = fakeExtension({
      get: (req) => ({
        ok: true,
        letter: {
          id: req.id,
          subject: 'Ваш отклик',
          from: { name: 'Ирина', address: 'hr@alfa.example' },
          text: 'Полный текст письма',
        },
      }),
    });
    reviewStore.set({ items: [item('o1')] });
    const { user } = await renderApp('/mail/review');
    await user.click(await screen.findByRole('button', { name: 'Открыть письмо' }));
    const dialog = await screen.findByRole('dialog');
    await expect(within(dialog).findByText('Полный текст письма')).resolves.toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Ваш отклик' })).toBeInTheDocument();
    expect(within(dialog).getByText('Ирина <hr@alfa.example>')).toBeInTheDocument();
    expect(ext.calls.find((c) => c.type === 'get')).toMatchObject({
      address: 'test.person@example.com',
      id: 'o1',
    });
    await user.click(within(dialog).getAllByRole('button', { name: 'Закрыть' }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('hides the letter button without connected mail', async () => {
    mailStore.set({ status: 'none', address: '', lastCheck: '', history: 'none' });
    reviewStore.set({ items: [item('h1')] });
    await renderApp('/mail/review');
    await screen.findByRole('button', { name: 'Верно' });
    expect(screen.queryByRole('button', { name: 'Открыть письмо' })).not.toBeInTheDocument();
  });
});
