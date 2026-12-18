import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { screen } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { collectStore } from '../model/collect';
import { mailStore } from '../model/store';
import type { MailState } from '../model/store';
import { reviewStore } from '../model/review';

const NOTICE = /письма за 3 месяца ещё не разобраны/;
const PARTIAL = /Сбор откликов из почты прервался/;
const mail = (p: Partial<MailState>): MailState => ({
  status: 'connected',
  address: 'test.person@example.com',
  lastCheck: '',
  history: 'none',
  ...p,
});
const review = (n: number) =>
  reviewStore.set({
    items: Array.from({ length: n }, (_, i) => ({
      id: `q${i}`,
      company: 'A',
      role: '',
      from: 'a@b.example',
      subject: 's',
      quote: 'q',
      status: 'viewed' as const,
    })),
  });
const today = async () => {
  await renderApp('/today');
  await screen.findAllByRole('heading', { level: 1 });
};

beforeEach(() => {
  review(0);
  collectStore.set({ status: 'idle', read: 0, total: 0, apps: [], review: 0 });
});

afterEach(() => collectStore.set({ status: 'idle', read: 0, total: 0, apps: [], review: 0 }));

describe('HistoryNotice on Today', () => {
  it('asks to collect when history is not read', async () => {
    mailStore.set(mail({ history: 'none' }));
    await today();
    expect(screen.getByText(NOTICE)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Собрать отклики' })).toHaveAttribute(
      'href',
      '/#/mail/collect',
    );
  });

  it('asks to resume a partial history', async () => {
    mailStore.set(mail({ history: 'partial' }));
    await today();
    expect(screen.getByText(PARTIAL)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Продолжить сбор' })).toHaveAttribute(
      'href',
      '/#/mail/collect',
    );
  });

  it.each([
    ['history is done', mail({ history: 'done' }), 'idle'],
    ['collection runs', mail({ history: 'none' }), 'run'],
    ['mail is expired', mail({ status: 'expired' }), 'idle'],
    ['mail is not connected', mail({ status: 'none' }), 'idle'],
  ] as const)('stays hidden when %s', async (_n, state, status) => {
    mailStore.set(state);
    collectStore.set({ status, read: 0, total: 0, apps: [], review: 0 });
    await today();
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
    expect(screen.queryByText(PARTIAL)).not.toBeInTheDocument();
  });
});

describe('ReviewNotice on Today', () => {
  it('links to letters waiting for review', async () => {
    mailStore.set(mail({ history: 'done' }));
    review(3);
    await today();
    expect(screen.getByText('3 письма ждут проверки')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Проверить' })).toHaveAttribute(
      'href',
      '/#/mail/review',
    );
  });

  it('stays hidden without mail or without letters', async () => {
    mailStore.set(mail({ status: 'none' }));
    review(2);
    await today();
    expect(screen.queryByText(/ждут проверки/)).not.toBeInTheDocument();
  });
});
