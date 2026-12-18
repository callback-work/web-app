import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';

async function boot(path: string) {
  vi.resetModules();
  return renderApp(path);
}

const settle = async () =>
  new Promise((resolve) => {
    setTimeout(resolve, 50);
  });

describe('app shell', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
  });

  it('opens the command palette with Ctrl+K and closes it again', async () => {
    await boot('/help');
    await screen.findByRole('heading', { level: 1, name: 'Помощь' });
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    await expect(
      screen.findByRole('dialog', { name: 'Поиск и команды' }),
    ).resolves.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'K', metaKey: true });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Поиск и команды' })).not.toBeInTheDocument(),
    );
  });

  it('opens the palette from the search param', async () => {
    await boot('/help?palette=true');
    await expect(
      screen.findByRole('dialog', { name: 'Поиск и команды' }),
    ).resolves.toBeInTheDocument();
  });

  it('opens the palette from the sidebar search', async () => {
    const { user } = await boot('/help');
    await screen.findByRole('heading', { level: 1, name: 'Помощь' });
    await user.click(screen.getAllByRole('button', { name: /^Поиск/ })[0]);
    await expect(
      screen.findByRole('dialog', { name: 'Поиск и команды' }),
    ).resolves.toBeInTheDocument();
  });

  it('moves focus to the content with the skip link', async () => {
    const { user } = await boot('/help');
    await screen.findByRole('heading', { level: 1, name: 'Помощь' });
    await user.click(screen.getByRole('link', { name: 'Перейти к содержимому' }));
    expect(document.activeElement).toBe(document.getElementById('content'));
  });

  it('shows the offline line when the browser goes offline', async () => {
    await boot('/help');
    await screen.findByRole('heading', { level: 1, name: 'Помощь' });
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    await expect(screen.findByText(/Нет сети. Трекер работает/)).resolves.toBeInTheDocument();
    online.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() =>
      expect(screen.queryByText(/Нет сети. Трекер работает/)).not.toBeInTheDocument(),
    );
  });
});

describe('demo panel', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
  });

  it('switches screen states and flags and keeps them', async () => {
    let view = await boot('/help');
    await view.user.click(await screen.findByRole('button', { name: 'Открыть демо-панель' }));
    const dialog = await screen.findByRole('dialog', { name: 'Демо' });
    await view.user.click(within(dialog).getByRole('radio', { name: 'Нет сети' }));
    await expect(screen.findByText(/Нет сети. Трекер работает/)).resolves.toBeInTheDocument();
    await view.user.click(within(dialog).getByRole('switch', { name: 'Вышла новая версия' }));
    await expect(screen.findByText('Вышла новая версия Callback.')).resolves.toBeInTheDocument();
    const { demoStore } = await import('@/shared/lib/demo');
    expect(demoStore.get()).toMatchObject({ screen: 'offline', newVersion: true });
    await settle();
    view.unmount();
    view = await boot('/help');
    await expect(screen.findByText(/Нет сети. Трекер работает/)).resolves.toBeInTheDocument();
    await view.user.click(screen.getByRole('button', { name: 'Открыть демо-панель' }));
    await view.user.click(
      within(await screen.findByRole('dialog', { name: 'Демо' })).getByRole('radio', {
        name: 'Обычное',
      }),
    );
    await waitFor(() =>
      expect(screen.queryByText(/Нет сети. Трекер работает/)).not.toBeInTheDocument(),
    );
  });

  it('opens the sample data from the own space', async () => {
    const { user } = await boot('/help');
    await user.click(await screen.findByRole('button', { name: 'Открыть демо-панель' }));
    const dialog = await screen.findByRole('dialog', { name: 'Демо' });
    expect(within(dialog).getByRole('button', { name: 'Первый запуск' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Демо-данные' }));
    expect(window.localStorage.getItem('callback:space')).toBe('sample');
    expect(window.location.hash).toBe('#/today');
  });

  it('starts over from the first run', async () => {
    const view = await boot('/help');
    const storage = await import('@/shared/lib/storage');
    storage.writeStored('targets', { list: [] });
    await settle();
    await view.user.click(await screen.findByRole('button', { name: 'Открыть демо-панель' }));
    await view.user.click(
      within(await screen.findByRole('dialog', { name: 'Демо' })).getByRole('button', {
        name: 'Первый запуск',
      }),
    );
    await waitFor(() => expect(window.location.hash).toBe('#/welcome'));
    expect(storage.storedKeys()).toStrictEqual([]);
  });

  it('returns to own data from the sample space', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    const { user } = await boot('/help');
    await user.click(await screen.findByRole('button', { name: 'Открыть демо-панель' }));
    const dialog = await screen.findByRole('dialog', { name: 'Демо' });
    expect(within(dialog).queryByRole('button', { name: 'Демо-данные' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Свои данные' }));
    expect(window.localStorage.getItem('callback:space')).toBeNull();
    expect(window.location.hash).toBe('#/welcome');
  });

  it('is available on bare pages and links to all screens', async () => {
    const { user, router } = await boot('/start');
    await user.click(await screen.findByRole('button', { name: 'Открыть демо-панель' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Демо' })).getByRole('link', {
        name: 'Все экраны',
      }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/screens'));
  });
});
