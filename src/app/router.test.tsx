import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';

async function boot(path: string) {
  vi.resetModules();
  return renderApp(path);
}

describe('router', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    document.title = '';
  });

  it('sends a first run from / to the onboarding', async () => {
    const { router } = await boot('/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/start'));
    expect(window.location.hash).toBe('#/start');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'С чего начнём?' }),
    ).resolves.toBeInTheDocument();
  });

  it('redirects / to /today once consent is given', async () => {
    const idb = await import('@/shared/lib/idb');
    await idb.loadSpace('own');
    await idb.writeIdb({ kv: [['onboarding', { consent: true, extTip: 'show' }]] });
    const { router } = await boot('/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/today'));
    expect(window.location.hash).toBe('#/today');
  });

  it('redirects / to /today when there is data without consent', async () => {
    const idb = await import('@/shared/lib/idb');
    await idb.loadSpace('own');
    await idb.writeIdb({ rows: { resumes: { put: [{ id: 'r-1' }], del: [] } } });
    const { router } = await boot('/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/today'));
  });

  it('opens /today directly even on a first run', async () => {
    const { router } = await boot('/today');
    await waitFor(() => expect(router.state.location.pathname).toBe('/today'));
  });

  it('shows NotFound for an unknown route with a way back', async () => {
    const { router, user } = await boot('/no-such-page');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Страница не найдена' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText(/Такого адреса в Callback нет/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Сегодня' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/today'));
  });

  it('renders shell pages inside the app shell with navigation', async () => {
    await boot('/help');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Помощь' }),
    ).resolves.toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Разделы' });
    expect(within(nav).getByRole('link', { name: /Цели/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Перейти к содержимому' })).toBeInTheDocument();
  });

  it('marks the current section in the sidebar and follows nav links', async () => {
    const { router, user } = await boot('/help');
    await screen.findByRole('heading', { level: 1, name: 'Помощь' });
    const nav = screen.getByRole('navigation', { name: 'Разделы' });
    await user.click(within(nav).getByRole('link', { name: /Цели/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/targets'));
    await waitFor(() =>
      expect(within(nav).getByRole('link', { name: /Цели/ })).toHaveAttribute(
        'aria-current',
        'page',
      ),
    );
  });

  it('renders bare pages without the sidebar', async () => {
    await boot('/start');
    await expect(
      screen.findByRole('heading', { name: 'С чего начнём?' }),
    ).resolves.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Разделы' })).not.toBeInTheDocument();
  });

  it('redirects /settings to the mail section', async () => {
    const { router } = await boot('/settings');
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/mail'));
  });

  it('serves the screens catalog in dev', async () => {
    await boot('/screens');
    await expect(screen.findByText('W-01')).resolves.toBeInTheDocument();
  });

  it('updates the document title from the page heading', async () => {
    await boot('/help');
    await screen.findByRole('heading', { level: 1, name: 'Помощь' });
    await waitFor(() => expect(document.title).toBe('Помощь · Callback'));
  });

  it('announces route changes after the first page', async () => {
    const { router } = await boot('/help');
    await screen.findByRole('heading', { level: 1, name: 'Помощь' });
    await waitFor(() => expect(document.title).toBe('Помощь · Callback'));
    await router.navigate({ to: '/start' });
    await screen.findByRole('heading', { name: 'С чего начнём?' });
    await vi.waitFor(
      () =>
        expect(
          document.querySelector('[aria-live="polite"][aria-atomic="true"]'),
        ).toHaveTextContent('Открыт раздел: С чего начнём?'),
      { timeout: 3000 },
    );
    expect(document.title).toBe('С чего начнём? · Callback');
  });
});
