import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { act, screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import type { Application } from '@/shared/model/types';

async function boot(path: string) {
  vi.resetModules();
  return renderApp(path);
}

const settle = async () =>
  new Promise((resolve) => {
    setTimeout(resolve, 50);
  });
const app = (id: string, company: string): Application => ({
  id,
  company,
  title: 'Аналитик данных',
  status: 'sent',
  city: 'Москва',
  source: 'manual',
  archived: false,
  history: [{ status: 'sent', at: new Date().toISOString(), source: 'manual' }],
});

describe('local-first persistence', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
  });

  it('keeps data across a reload', async () => {
    let view = await boot('/targets');
    const [add] = await screen.findAllByRole('button', { name: 'Добавить компанию' });
    await view.user.click(add);
    const dialog = await screen.findByRole('dialog', { name: 'Новая цель' });
    await view.user.type(within(dialog).getByLabelText('Компания'), 'Яндекс');
    await view.user.click(within(dialog).getByRole('button', { name: 'Добавить компанию' }));
    await waitFor(() => expect(view.router.state.location.pathname).toBe('/company/Яндекс'));
    const { db, persist } = await import('@/shared/api/db');
    db.applications.push(app('a1', 'Яндекс'));
    persist();
    const { setTheme } = await import('@/features/settings/model/theme');
    setTheme('dark');
    await settle();
    view.unmount();

    view = await boot('/targets');
    await expect(screen.findByText('Яндекс')).resolves.toBeInTheDocument();
    expect(screen.getByText('Хорошо бы')).toBeInTheDocument();
    const fresh = await import('@/shared/api/db');
    expect(fresh.db).not.toBe(db);
    expect(fresh.db.applications.map((a) => a.id)).toStrictEqual(['a1']);
    expect(window.localStorage.getItem('callback:theme')).toBe('"dark"');
    view.unmount();

    view = await boot('/company/Яндекс');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Яндекс' }),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('В целях: Хорошо бы')).toBeInTheDocument();
  });

  it('picks up changes from another tab', async () => {
    await boot('/company/Новая');
    await expect(screen.findByText('Новая: ничего нет')).resolves.toBeInTheDocument();

    vi.resetModules();
    const other = await import('./data');
    await other.openData();
    const storage = await import('@/shared/lib/storage');
    const { db, persist } = await import('@/shared/api/db');

    act(() =>
      storage.writeStored('targets', {
        list: [
          {
            id: 't1',
            company: 'Новая',
            tier: 'dream',
            people: [],
            addedAt: new Date().toISOString(),
          },
        ],
      }),
    );
    await expect(screen.findByText('В целях: Мечта')).resolves.toBeInTheDocument();

    db.applications.push(app('a2', 'Новая'));
    persist();
    await expect(
      screen.findByText('Аналитик данных', {}, { timeout: 3000 }),
    ).resolves.toBeInTheDocument();
  });

  it('ignores another tab that works in a different space', async () => {
    await boot('/company/Чужая');
    await expect(screen.findByText('Чужая: ничего нет')).resolves.toBeInTheDocument();
    window.localStorage.setItem('callback:space', 'sample');
    vi.resetModules();
    const storage = await import('@/shared/lib/storage');
    storage.writeStored('targets', {
      list: [
        {
          id: 't1',
          company: 'Чужая',
          tier: 'dream',
          people: [],
          addedAt: new Date().toISOString(),
        },
      ],
    });
    await settle();
    expect(screen.getByText('Чужая: ничего нет')).toBeInTheDocument();
  });
});
