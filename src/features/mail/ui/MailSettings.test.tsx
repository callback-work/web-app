import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { correctionsStore } from '@/features/tracker/model/corrections';
import { collectStore } from '../model/collect';
import { mailStore } from '../model/store';
import type { MailState } from '../model/store';
import { reviewStore } from '../model/review';
import { fakeExtension } from '../test/fakeExtension';
import type { FakeExtension } from '../test/fakeExtension';

const ADDRESS = 'test.person@gmail.com';
const connected = (p: Partial<MailState> = {}): MailState => ({
  status: 'connected',
  address: ADDRESS,
  connectedAt: '2026-11-01T09:00:00.000Z',
  lastCheck: '2026-12-18T09:30:00.000Z',
  history: 'done',
  historyAt: '2026-11-02T09:00:00.000Z',
  ...p,
});
let ext: FakeExtension | null = null;

const mailCard = async () => screen.findByRole('region', { name: 'Почта' });

beforeEach(() => {
  mailStore.set(connected());
  reviewStore.set({ items: [] });
  correctionsStore.set({ list: [] });
  collectStore.set({ status: 'idle', read: 0, total: 0, apps: [], review: 0 });
});

afterEach(() => {
  collectStore.set({ status: 'idle', read: 0, total: 0, apps: [], review: 0 });
  ext?.stop();
  ext = null;
});

describe('MailSettings', () => {
  it('offers to connect mail when there is none', async () => {
    mailStore.set({ status: 'none', address: '', lastCheck: '', history: 'none' });
    await renderApp('/settings/mail');
    await expect(screen.findByText('Почта не подключена')).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Подключить почту' })).toHaveAttribute(
      'href',
      '/#/mail/connect',
    );
  });

  it('shows the connected mailbox rows', async () => {
    ext = fakeExtension();
    await renderApp('/settings/mail');
    const card = await mailCard();
    expect(within(card).getByText(ADDRESS)).toBeInTheDocument();
    expect(within(card).getByText(/^Gmail, только чтение\. Подключена /)).toBeInTheDocument();
    expect(within(card).getByText('Письма за 3 месяца')).toBeInTheDocument();
    expect(within(card).getByText(/^Разобраны /)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Открыть' })).toHaveAttribute(
      'href',
      '/#/mail/collect',
    );
    expect(within(card).getByText('Письма на проверку')).toBeInTheDocument();
    expect(within(card).getByText('Все письма проверены')).toBeInTheDocument();
    expect(within(card).getByText(/^Последняя проверка в /)).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Проверить сейчас' })).toBeInTheDocument();
    expect(screen.getByText(/Расширение проверяет почту каждые 15 минут/)).toBeInTheDocument();
    expect(
      screen.getByText('Своих правил пока нет. Они появятся, когда вы поправите статус из письма.'),
    ).toBeInTheDocument();
  });

  it('explains that background checks need the extension', async () => {
    mailStore.set(connected({ lastCheck: '' }));
    await renderApp('/settings/mail');
    const card = await mailCard();
    expect(within(card).getByText('Проверок ещё не было')).toBeInTheDocument();
    expect(
      within(card).queryByRole('button', { name: 'Проверить сейчас' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Без расширения новые письма не проверяются/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Добавить расширение' })).toHaveAttribute(
      'href',
      '/#/extension',
    );
  });

  it.each([
    [
      { history: 'none' as const },
      'Ещё не разобраны: Callback не знает об откликах, которые уже были',
      'Собрать отклики',
    ],
    [{ history: 'partial' as const }, 'Сбор прервался, найденное сохранено', 'Продолжить сбор'],
  ])('shows the history state %o', async (patch, text, action) => {
    mailStore.set(connected(patch));
    await renderApp('/settings/mail');
    const card = await mailCard();
    expect(within(card).getByText(text)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: action })).toHaveAttribute(
      'href',
      '/#/mail/collect',
    );
  });

  it('shows a running collection', async () => {
    collectStore.set({ status: 'run', read: 3, total: 10, apps: [], review: 0 });
    await renderApp('/settings/mail');
    expect(within(await mailCard()).getByText('Идёт сбор: прочитано 3')).toBeInTheDocument();
  });

  it('links to letters waiting for review', async () => {
    reviewStore.set({
      items: [1, 2].map((n) => ({
        id: `q${n}`,
        company: 'Альфа Лаб',
        role: '',
        from: 'hr@alfa.example',
        subject: 's',
        quote: 'q',
        status: 'viewed' as const,
      })),
    });
    await renderApp('/settings/mail');
    const card = await mailCard();
    expect(within(card).getByText('2 письма ждут проверки')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Проверить' })).toHaveAttribute(
      'href',
      '/#/mail/review',
    );
  });

  it('checks mail now', async () => {
    ext = fakeExtension({ mailCheck: () => ({ ok: true, letters: 2 }) });
    const { user } = await renderApp('/settings/mail');
    await user.click(within(await mailCard()).getByRole('button', { name: 'Проверить сейчас' }));
    await expect(screen.findByText('Новых письма: 2')).resolves.toBeInTheDocument();
    ext.handle('mailCheck', () => ({ ok: true, letters: 0 }));
    await user.click(screen.getByRole('button', { name: 'Проверить сейчас' }));
    await expect(screen.findByText('Новых писем нет')).resolves.toBeInTheDocument();
  });

  it('marks mail as expired when the check is refused, and back when it passes', async () => {
    ext = fakeExtension({ mailCheck: () => ({ error: 'auth' }) });
    const { user } = await renderApp('/settings/mail');
    await user.click(within(await mailCard()).getByRole('button', { name: 'Проверить сейчас' }));
    await expect(
      screen.findByText(/Почта не приняла адрес или пароль/),
    ).resolves.toBeInTheDocument();
    await expect(
      screen.findByText(
        'Gmail не пускает Callback: пароль приложения больше не подходит. Статусы не обновляются.',
      ),
    ).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Войти снова' })).toHaveAttribute(
      'href',
      '/#/mail/connect',
    );
    expect(mailStore.get().status).toBe('expired');
    ext.handle('mailCheck', () => ({ ok: true, letters: 1 }));
    await user.click(screen.getByRole('button', { name: 'Проверить сейчас' }));
    await waitFor(() => expect(mailStore.get().status).toBe('connected'));
    expect(screen.queryByText(/не пускает Callback/)).not.toBeInTheDocument();
  });

  it('disconnects and forgets the review queue', async () => {
    ext = fakeExtension({ logout: () => ({ ok: true }) });
    reviewStore.set({
      items: [
        {
          id: 'q1',
          company: 'A',
          role: '',
          from: 'a@b.example',
          subject: 's',
          quote: 'q',
          status: 'viewed',
        },
      ],
    });
    const { user } = await renderApp('/settings/mail');
    await user.click(within(await mailCard()).getByRole('button', { name: 'Отключить' }));
    await expect(screen.findByText('Почта не подключена')).resolves.toBeInTheDocument();
    await expect(
      screen.findByText('Почта отключена, пароль удалён с компьютера'),
    ).resolves.toBeInTheDocument();
    expect(mailStore.get()).toMatchObject({ status: 'none', history: 'none' });
    expect(reviewStore.get().items).toStrictEqual([]);
    expect(ext.calls.find((c) => c.type === 'logout')).toMatchObject({ address: ADDRESS });
  });

  it('lists and removes own rules', async () => {
    correctionsStore.set({
      list: [
        {
          at: '2026-12-01T10:00:00.000Z',
          company: 'Альфа Лаб',
          was: 'viewed',
          now: 'test_task',
          quote: 'Посмотрите наш кейс до пятницы. Спасибо',
          shared: true,
        },
        {
          at: '2026-12-02T10:00:00.000Z',
          company: 'Пицца',
          was: 'viewed',
          now: 'none',
          quote: 'Скидка',
        },
      ],
    });
    const { user } = await renderApp('/settings/mail');
    const rules = await screen.findByRole('region', { name: 'Правила разбора писем' });
    expect(within(rules).getByText('«Посмотрите наш кейс до пятницы»')).toBeInTheDocument();
    expect(
      within(rules).getByText(/Из письма Альфа Лаб, .* · шаблон отправлен/),
    ).toBeInTheDocument();
    expect(within(rules).queryByText(/Скидка/)).not.toBeInTheDocument();
    await user.click(within(rules).getByRole('button', { name: 'Удалить' }));
    await expect(screen.findByText('Правило удалено')).resolves.toBeInTheDocument();
    expect(within(rules).getByText(/Своих правил пока нет/)).toBeInTheDocument();
    expect(correctionsStore.get().list.map((c) => c.company)).toStrictEqual(['Пицца']);
  });
});
