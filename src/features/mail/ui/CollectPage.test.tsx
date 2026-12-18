import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { db } from '@/shared/api/db';
import { collectStore } from '../model/collect';
import { mailStore } from '../model/store';
import { reviewStore } from '../model/review';
import type { Letter, Page } from '../model/helper';
import { fakeExtension } from '../test/fakeExtension';
import type { FakeExtension, Handler } from '../test/fakeExtension';
import type { Ask, Answer } from '@/features/models/model/llm';

const ask = vi.fn<(a: Ask) => Promise<Answer<unknown>>>();
const route = { value: null as string | null };
vi.mock(import('@/features/models/model/llm'), () => ({
  ask: async <T,>(a: Ask) => ask(a) as Promise<Answer<T>>,
}));
vi.mock(import('@/features/models/model/store'), async (orig) => ({
  ...(await orig()),
  routeFor: () => route.value,
}));

const ADDRESS = 'test.person@example.com';
const seq = { n: 0 };
const fresh = (l: Letter): Letter => {
  seq.n += 1;
  return { ...l, id: `${l.id}-${seq.n}` };
};
const INVITE: Letter = {
  id: 'l-invite',
  from: { name: 'Альфа Лаб', address: 'hr@alfa.example' },
  subject: 'Приглашение',
  text: 'Приглашаем вас на собеседование, выберите удобное время.',
};
const VIEWED: Letter = {
  id: 'l-viewed',
  from: { name: 'Север', address: 'hr@sever.example' },
  subject: 'Отклик',
  text: 'Мы получили ваш отклик и рассматриваем ваше резюме.',
};
const page = (letters: Letter[], p: Partial<Page> = {}): Page => ({
  letters,
  cursor: { validity: 1, uid: 10 },
  more: false,
  remaining: 0,
  ...p,
});
const answer = (data: Record<string, unknown>) => ({ data, model: 'm', ref: 'r', local: false });

const readingFor = (prompt: string) =>
  prompt.includes('ТЕМА: Приглашение')
    ? answer({
        company: 'Альфа Лаб',
        role: 'Аналитик данных',
        status: 'invited',
        quote: 'Приглашаем вас',
        confidence: 0.95,
      })
    : answer({
        company: 'Север',
        role: '',
        status: 'viewed',
        quote: 'Мы получили ваш отклик',
        confidence: 0.6,
      });

const timeoutOnSecondPage = (): Handler => {
  let n = 0;
  return (req) => {
    n += 1;
    if (n === 1) {
      return page([fresh(VIEWED)], {
        more: true,
        remaining: 1,
        cursor: { validity: 1, uid: 5 },
      });
    }
    if (n === 2) {
      return { error: 'timeout' };
    }
    expect(req.after).toStrictEqual({ validity: 1, uid: 5 });
    return page([fresh(INVITE)]);
  };
};

let ext: FakeExtension | null = null;
let release: (p: Page | { error: string }) => void;
const pendingFetch = async () =>
  new Promise((resolve) => {
    release = resolve;
  });
const status = async () => screen.findByText(/Прочитали|Ищем письма/);

beforeEach(() => {
  release = () => {};
  route.value = null;
  ask.mockReset();
  reviewStore.set({ items: [] });
  collectStore.set({ status: 'idle', read: 0, total: 0, apps: [], review: 0 });
  mailStore.set({ status: 'connected', address: ADDRESS, lastCheck: '', history: 'none' });
});

afterEach(() => {
  collectStore.set({ status: 'idle', read: 0, total: 0, apps: [], review: 0 });
  ext?.stop();
  ext = null;
});

describe('CollectPage', () => {
  it('asks to connect mail first', async () => {
    mailStore.set({ status: 'none', address: '', lastCheck: '', history: 'none' });
    await renderApp('/mail/collect');
    await expect(screen.findByText('Почта не подключена')).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Подключить почту' })).toHaveAttribute(
      'href',
      '/#/mail/connect',
    );
  });

  it('says letters are already read when history is done', async () => {
    mailStore.set({
      status: 'connected',
      address: ADDRESS,
      lastCheck: '',
      history: 'done',
      historyAt: '2026-12-01T10:00:00.000Z',
    });
    ext = fakeExtension({
      fetch: () => {
        throw new Error('should not fetch');
      },
    });
    await renderApp('/mail/collect');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Отклики собраны' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText(/Письма за 3 месяца разобраны/)).toBeInTheDocument();
    expect(ext.calls.filter((c) => c.type === 'fetch')).toHaveLength(0);
  });

  it('shows progress, then the found applications and the review link', async () => {
    route.value = 'key:k1:m';
    ask.mockImplementation(async ({ prompt }) => readingFor(prompt));
    ext = fakeExtension({ fetch: pendingFetch });
    const { user, router } = await renderApp('/mail/collect');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Собираем отклики из почты' }),
    ).resolves.toBeInTheDocument();
    await expect(status()).resolves.toHaveTextContent('Ищем письма в ящике');
    expect(screen.queryByText(/Модель не подключена/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Остановить' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Продолжить в фоне' })).toBeInTheDocument();
    await waitFor(() =>
      expect(ext!.calls.find((c) => c.type === 'fetch')).toMatchObject({
        address: ADDRESS,
        sinceDays: 90,
      }),
    );
    release(page([fresh(INVITE), fresh(VIEWED)]));
    await expect(
      screen.findByText('Готово. Нашли откликов: 1. Писем, в которых Callback не уверен: 1.'),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('Прочитали 2 из 2 писем')).toBeInTheDocument();
    const card = await screen.findByRole('region', { name: 'Нашли откликов: 1' });
    expect(within(card).getByRole('link', { name: /Альфа Лаб/ })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/#\/tracker\/app-/),
    );
    expect(mailStore.get().history).toBe('done');
    expect(reviewStore.get().items.map((x) => x.company)).toStrictEqual(['Север']);
    await user.click(screen.getByRole('link', { name: 'Проверить письма' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mail/review'));
  });

  it('warns about invitations left without an answer', async () => {
    route.value = 'key:k1:m';
    ask.mockResolvedValue(
      answer({ company: 'Альфа Лаб', role: '', status: 'viewed', quote: 'q', confidence: 0.95 }),
    );
    ext = fakeExtension({ fetch: pendingFetch });
    await renderApp('/mail/collect');
    await waitFor(() => expect(ext!.calls.some((c) => c.type === 'fetch')).toBe(true));
    db.applications = [
      {
        id: 'app-alfa',
        company: 'Альфа Лаб',
        title: 'Аналитик',
        city: '',
        source: 'site',
        status: 'invited',
        archived: false,
        history: [],
        next: { kind: 'choose_time' },
      },
    ];
    release(page([fresh(INVITE)]));
    const line = await screen.findByText('1 приглашение осталось без ответа: Альфа Лаб');
    expect(line).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ответить' })).toHaveAttribute(
      'href',
      '/#/tracker/app-alfa',
    );
  });

  it('reads by rules without a model and sends letters to review', async () => {
    ext = fakeExtension({ fetch: () => page([fresh(INVITE)]) });
    await renderApp('/mail/collect');
    await expect(
      screen.findByText('Готово. Нашли откликов: 0. Писем, в которых Callback не уверен: 1.'),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText(/Модель не подключена/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Подключить модель' })).toHaveAttribute(
      'href',
      '/#/settings/models',
    );
    expect(ask).not.toHaveBeenCalled();
  });

  it('shows the empty view when nothing was found', async () => {
    ext = fakeExtension({
      fetch: () =>
        page([
          {
            ...fresh(VIEWED),
            subject: 'Скидки',
            text: 'Купите пиццу',
            from: { address: 'shop@pizza.example' },
          },
        ]),
    });
    await renderApp('/mail/collect');
    await expect(screen.findByText('В этой почте откликов не нашли')).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Подключить другую почту' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Добавить отклик вручную' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Сохранить вакансию' })).toBeInTheDocument();
  });

  it('sends to the connect screen when the password stopped working', async () => {
    ext = fakeExtension({ fetch: () => ({ error: 'auth' }) });
    const { user, router } = await renderApp('/mail/collect');
    await expect(screen.findByRole('alert')).resolves.toHaveTextContent(
      /Почта не приняла адрес или пароль/,
    );
    expect(mailStore.get().status).toBe('expired');
    await user.click(screen.getByRole('button', { name: 'Продолжить' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mail/connect'));
  });

  it('resumes after a timeout from the last page', async () => {
    ext = fakeExtension({ fetch: timeoutOnSecondPage() });
    const { user } = await renderApp('/mail/collect');
    await expect(screen.findByRole('alert')).resolves.toHaveTextContent(
      'Почта не ответила вовремя. Попробуйте ещё раз.',
    );
    expect(screen.getByText('Прочитали 1 из 2 писем')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Продолжить' }));
    await expect(
      screen.findByText('Готово. Нашли откликов: 0. Писем, в которых Callback не уверен: 2.'),
    ).resolves.toBeInTheDocument();
  });

  it('stops after the current page', async () => {
    ext = fakeExtension({ fetch: pendingFetch });
    const { user } = await renderApp('/mail/collect');
    await user.click(await screen.findByRole('button', { name: 'Остановить' }));
    await expect(
      screen.findByText('Останавливаем после текущих писем'),
    ).resolves.toBeInTheDocument();
    release(page([fresh(VIEWED)], { more: true, remaining: 30 }));
    await expect(
      screen.findByText(/Сбор остановлен, найденное сохранено/),
    ).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Перейти к Сегодня' })).toBeInTheDocument();
  });

  it('keeps following the run in a toast after leaving the page', async () => {
    ext = fakeExtension({ fetch: pendingFetch });
    const { user, router } = await renderApp('/mail/collect');
    await user.click(await screen.findByRole('link', { name: 'Продолжить в фоне' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/today'));
    await expect(screen.findByText('Собираем отклики из почты')).resolves.toBeInTheDocument();
    release(page([fresh(INVITE)]));
    await expect(screen.findByText('Отклики собраны')).resolves.toBeInTheDocument();
    expect(
      screen.getByText('Нашли откликов: 0. Писем, в которых Callback не уверен: 1.'),
    ).toBeInTheDocument();
  });
});
