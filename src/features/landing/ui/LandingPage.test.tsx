import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

async function open(path: string) {
  vi.resetModules();
  indexedDB = new IDBFactory();
  const { openData } = await import('@/app/data');
  await openData();
  const { renderApp } = await import('@/test/app');
  return renderApp(path);
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('offline');
    }),
  );
});

describe('LandingPage', () => {
  it('renders the hero, features and site navigation', async () => {
    await open('/welcome');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Отклики под контролем' }),
    ).resolves.toBeInTheDocument();
    for (const f of ['Резюме по фактам', 'Ответы сами', 'Собеседования']) {
      expect(screen.getByRole('heading', { level: 2, name: f })).toBeInTheDocument();
    }
    const nav = screen.getByRole('navigation', { name: 'Разделы сайта' });
    expect(within(nav).getByRole('link', { name: 'Тарифы' })).toHaveAttribute(
      'href',
      expect.stringMatching(/#\/plans$/),
    );
    expect(screen.getByRole('figure', { name: 'Как выглядит Callback' })).toBeInTheDocument();
    expect(document.title).toBe('Отклики под контролем · Callback');
  });

  it('opens the app start page', async () => {
    const { user, router } = await open('/welcome');
    const [link] = await screen.findAllByRole('link', { name: 'Открыть Callback' });
    await user.click(link);
    await waitFor(() => expect(router.state.location.pathname).toBe('/start'));
    await expect(
      screen.findByRole('heading', { level: 1, name: 'С чего начнём?' }),
    ).resolves.toBeInTheDocument();
  });

  it('warns about missing extension support outside Chrome and hides the note', async () => {
    const { user } = await open('/welcome');
    await expect(
      screen.findByText(/В этом браузере Callback работает без расширения/),
    ).resolves.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Понятно' }));
    await waitFor(() =>
      expect(
        screen.queryByText(/В этом браузере Callback работает без расширения/),
      ).not.toBeInTheDocument(),
    );
  });

  it('hides the browser note in Chrome', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/140.0 Safari/537.36',
    );
    await open('/welcome');
    await screen.findByRole('heading', { level: 1, name: 'Отклики под контролем' });
    expect(
      screen.queryByText(/В этом браузере Callback работает без расширения/),
    ).not.toBeInTheDocument();
  });

  it('shows the invite note for a referral link', async () => {
    await open('/welcome?ref=ABC123');
    await expect(
      screen.findByText(
        'Вас пригласили. После первой адаптации резюме вы и друг получите месяц Pro.',
      ),
    ).resolves.toBeInTheDocument();
  });

  it('shows the outage screen', async () => {
    await open('/welcome?state=down');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Callback сейчас не открывается' }),
    ).resolves.toBeInTheDocument();
    expect(
      screen.getByText('Сайт недоступен. Ваши данные хранятся в браузере и никуда не делись.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Отклики под контролем' }),
    ).not.toBeInTheDocument();
  });
});

describe('LettersPage', () => {
  it('shows sample emails', async () => {
    await open('/letters');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Письма Callback' }),
    ).resolves.toBeInTheDocument();
    for (const h of ['Код для входа в Callback', 'Оплата прошла', 'Аккаунт и данные удалены']) {
      expect(screen.getByRole('heading', { level: 2, name: h })).toBeInTheDocument();
    }
    expect(screen.getByText('482 913')).toBeInTheDocument();
  });
});
