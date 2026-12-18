import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { render, screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import type { Application } from '@/shared/model/types';

const blobs: Blob[] = [];
const downloads: string[] = [];

async function boot(path: string) {
  vi.resetModules();
  const app = await renderApp(path);
  const { Toasts } = await import('@/shared/ui');
  render(<Toasts />);
  return app;
}

const settle = async () =>
  new Promise((resolve) => {
    setTimeout(resolve, 50);
  });
const lastBlob = () => blobs.at(-1)!;
const asFile = async (b: Blob, name = 'callback-backup.json') =>
  new File([await b.text()], name, { type: 'application/json' });

async function upload(
  dialog: HTMLElement,
  file: File,
  user: Awaited<ReturnType<typeof renderApp>>['user'],
) {
  const input = dialog.querySelector<HTMLInputElement>('input[type="file"]');
  expect(input).not.toBeNull();
  await user.upload(input!, file);
}

async function idbCount(name: string, store: string) {
  const conn = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open(name);
    r.addEventListener('success', () => resolve(r.result));
    r.addEventListener('error', () => reject(r.error ?? new Error('open')));
  });
  const n = await new Promise<number>((resolve) => {
    const r = conn.transaction(store).objectStore(store).count();
    r.addEventListener('success', () => resolve(r.result));
  });
  conn.close();
  return n;
}

describe('privacy settings', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    blobs.length = 0;
    downloads.length = 0;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: (b: Blob) => {
        blobs.push(b);
        return `blob:${blobs.length}`;
      },
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: () => {},
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'storage');
  });

  it('exports a backup of the sample space and imports it into an empty browser', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    let app = await boot('/settings/privacy');
    await app.user.click(await screen.findByRole('button', { name: 'Сохранить копию' }));
    let dialog = await screen.findByRole('dialog', { name: 'Резервная копия' });
    expect(within(dialog).getByRole('tab', { name: 'Сохранить' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await app.user.click(within(dialog).getByRole('button', { name: 'Сохранить копию' }));
    await expect(
      screen.findByText(`Копия сохранена: callback-${new Date().toISOString().slice(0, 10)}.json`),
    ).resolves.toBeInTheDocument();
    expect(downloads).toStrictEqual([`callback-${new Date().toISOString().slice(0, 10)}.json`]);
    const backup = JSON.parse(await lastBlob().text());
    expect(backup).toMatchObject({ app: 'callback', version: 1 });
    expect(backup.db.applications.length).toBeGreaterThan(5);
    expect(backup.stores.outbox.list.length).toBeGreaterThan(0);
    expect(backup.stores).not.toHaveProperty('demo');
    expect(backup.stores).not.toHaveProperty('dbVersion');
    const { lastBackup } = await import('../model/backup');
    expect(lastBackup()?.length).toBeGreaterThan(0);
    const file = await asFile(lastBlob());
    const count = backup.db.applications.length;
    app.unmount();

    window.localStorage.removeItem('callback:space');
    globalThis.indexedDB = new IDBFactory();
    app = await boot('/settings/privacy?backup=restore');
    dialog = await screen.findByRole('dialog', { name: 'Резервная копия' });
    expect(within(dialog).getByRole('tab', { name: 'Восстановить' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await upload(dialog, file, app.user);
    await expect(screen.findByText(/Данные восстановлены/)).resolves.toBeInTheDocument();
    expect(downloads.at(-1)).toMatch(/^before-restore-callback-/);
    const before = JSON.parse(await lastBlob().text());
    expect(before.db.applications).toStrictEqual([]);
    await settle();
    await expect(idbCount('callback', 'applications')).resolves.toBe(count);
    app.unmount();

    app = await boot('/settings/privacy/log');
    const { db } = await import('@/shared/api/db');
    expect(db.applications).toHaveLength(count);
    await expect(screen.findByText('Адаптация резюме под Альфа Лаб')).resolves.toBeInTheDocument();
  });

  it('protects a backup with a password', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    let app = await boot('/settings/privacy?backup=save');
    let dialog = await screen.findByRole('dialog', { name: 'Резервная копия' });
    await app.user.type(within(dialog).getByLabelText('Пароль на файл'), 'секрет');
    await app.user.click(within(dialog).getByRole('button', { name: 'Сохранить копию' }));
    await screen.findByText(/Копия сохранена/);
    const sealed = JSON.parse(await lastBlob().text());
    expect(sealed).toHaveProperty('sealed.data');
    expect(sealed).not.toHaveProperty('db');
    const file = await asFile(lastBlob());
    app.unmount();

    window.localStorage.removeItem('callback:space');
    globalThis.indexedDB = new IDBFactory();
    app = await boot('/settings/privacy?backup=restore');
    dialog = await screen.findByRole('dialog', { name: 'Резервная копия' });
    await upload(dialog, file, app.user);
    const pw = await within(dialog).findByLabelText('Копия защищена паролем');
    await app.user.type(pw, 'неверно');
    await app.user.click(within(dialog).getByRole('button', { name: 'Открыть копию' }));
    await expect(within(dialog).findByText('Пароль не подходит')).resolves.toBeInTheDocument();
    await app.user.clear(pw);
    await app.user.type(pw, 'секрет');
    await app.user.click(within(dialog).getByRole('button', { name: 'Открыть копию' }));
    await expect(
      screen.findByText(/Данные восстановлены/, {}, { timeout: 3000 }),
    ).resolves.toBeInTheDocument();
    const { db } = await import('@/shared/api/db');
    expect(db.applications.length).toBeGreaterThan(5);
  });

  it('rejects a file that is not a Callback backup', async () => {
    const app = await boot('/settings/privacy?backup=restore');
    const dialog = await screen.findByRole('dialog', { name: 'Резервная копия' });
    await upload(
      dialog,
      new File(['{"hello":1}'], 'other.json', { type: 'application/json' }),
      app.user,
    );
    await expect(
      within(dialog).findByText('Файл повреждён или это не копия Callback.'),
    ).resolves.toBeInTheDocument();
    expect(within(dialog).getByText('Выбрать другую копию')).toBeInTheDocument();
    const { db } = await import('@/shared/api/db');
    expect(db.applications).toStrictEqual([]);
  });

  it('closes the backup dialog and clears the search param', async () => {
    const { router, user } = await boot('/settings/privacy?backup=save');
    const dialog = await screen.findByRole('dialog', { name: 'Резервная копия' });
    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('backup'));
    expect(downloads).toStrictEqual([]);
  });

  it('remembers the stats decision', async () => {
    let app = await boot('/settings/privacy');
    await app.user.click(await screen.findByRole('button', { name: 'Отправлять' }));
    expect(screen.getByText('Сейчас: отправляем')).toBeInTheDocument();
    await expect(screen.findByText('Статистика включена')).resolves.toBeInTheDocument();
    await settle();
    app.unmount();
    app = await boot('/settings/privacy');
    await expect(screen.findByText('Сейчас: отправляем')).resolves.toBeInTheDocument();
    await app.user.click(screen.getByRole('button', { name: 'Не отправлять' }));
    expect(screen.getByText('Сейчас: не отправляем')).toBeInTheDocument();
  });

  it('shows storage usage and asks for persistent storage', async () => {
    const persist = vi.fn<() => Promise<boolean>>().mockResolvedValue(true);
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: {
        estimate: async () => ({ usage: 2_500_000 }),
        persisted: async () => false,
        persist,
      },
    });
    const { user } = await boot('/settings/privacy');
    await expect(screen.findByText(/Callback занимает 2,5 MB/)).resolves.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Попросить постоянное хранилище' }));
    expect(persist).toHaveBeenCalledWith();
    await expect(
      screen.findByText('Браузер обещал не стирать данные Callback'),
    ).resolves.toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Попросить постоянное хранилище' }),
      ).not.toBeInTheDocument(),
    );
  });

  it('wipes all data after confirmation', async () => {
    window.localStorage.setItem('callback:theme', JSON.stringify('dark'));
    const app = await boot('/settings/privacy');
    await app.user.click(await screen.findByRole('button', { name: 'Отправлять' }));
    const { db, persist } = await import('@/shared/api/db');
    const extra: Application = {
      id: 'a1',
      company: 'Компания',
      title: 'Аналитик',
      status: 'sent',
      city: '',
      source: 'manual',
      archived: false,
      history: [],
    };
    db.applications.push(extra);
    persist();
    await settle();
    await expect(idbCount('callback', 'applications')).resolves.toBe(1);
    await app.user.click(screen.getByRole('button', { name: 'Удалить' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Удалить все данные Callback?' });
    expect(within(dialog).getByText(/Подписка Pro активна/)).toBeInTheDocument();
    await app.user.click(within(dialog).getByRole('button', { name: 'Удалить без копии' }));
    await expect(
      screen.findByRole('alertdialog', { name: 'Удаляем данные' }),
    ).resolves.toBeInTheDocument();
    await waitFor(() => expect(window.location.hash).toBe('#/no-data'), { timeout: 5000 });
    expect(downloads).toStrictEqual([]);
    await expect(idbCount('callback', 'applications')).resolves.toBe(0);
    await expect(idbCount('callback', 'kv')).resolves.toBe(0);
    expect(Object.keys(window.localStorage).filter((k) => k.startsWith('callback:'))).toStrictEqual(
      [],
    );
    const { storedKeys } = await import('@/shared/lib/storage');
    expect(storedKeys()).toStrictEqual([]);
  }, 10_000);

  it('signs out of mail before wiping so the password leaves the keychain', async () => {
    const app = await boot('/settings/privacy?delete=true');
    const { mailStore } = await import('@/features/mail/model/store');
    const { helper } = await import('@/features/mail/model/helper');
    const logout = vi.spyOn(helper, 'logout').mockResolvedValue({ ok: true });
    const watch = vi.spyOn(helper, 'watch').mockImplementation(() => {});
    mailStore.set((s) => ({ ...s, status: 'connected', address: 'test.person@example.com' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Удалить все данные Callback?' });
    await app.user.click(within(dialog).getByRole('button', { name: 'Удалить без копии' }));
    await waitFor(() => expect(window.location.hash).toBe('#/no-data'), { timeout: 5000 });
    expect(logout).toHaveBeenCalledExactlyOnceWith('test.person@example.com');
    expect(watch).toHaveBeenCalledWith(null);
  }, 10_000);

  it('saves a backup before wiping when asked', async () => {
    const app = await boot('/settings/privacy?delete=true');
    const dialog = await screen.findByRole('alertdialog', { name: 'Удалить все данные Callback?' });
    await app.user.click(within(dialog).getByRole('button', { name: 'Сохранить копию и удалить' }));
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(JSON.parse(await lastBlob().text())).toMatchObject({ app: 'callback' });
    await waitFor(() => expect(window.location.hash).toBe('#/no-data'), { timeout: 5000 });
  }, 10_000);

  it('cancels wiping', async () => {
    const { router, user } = await boot('/settings/privacy?delete=true');
    const dialog = await screen.findByRole('alertdialog', { name: 'Удалить все данные Callback?' });
    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('delete'));
  });
});

describe('outgoing log', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
  });

  it('lists what left the browser and opens an entry', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    const { user } = await boot('/settings/privacy/log');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Журнал отправок' }),
    ).resolves.toBeInTheDocument();
    await user.click(await screen.findByText('Адаптация резюме под Альфа Лаб'));
    const dialog = await screen.findByRole('dialog', { name: 'Адаптация резюме под Альфа Лаб' });
    expect(within(dialog).getByText('Что ушло')).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Перед отправкой убрали: имя, почту и телефон/),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Здесь осталось личное' }));
    await expect(screen.findByText(/Спасибо/)).resolves.toBeInTheDocument();
  });

  it('shows an empty log for a new user', async () => {
    await boot('/settings/privacy/log');
    await expect(
      screen.findByText('Из этого браузера пока ничего не уходило'),
    ).resolves.toBeInTheDocument();
  });
});

describe('no data page', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
  });

  it('offers restore, a fresh start and support', async () => {
    const { user, router } = await boot('/no-data');
    await expect(
      screen.findByRole('heading', { name: 'В этом браузере данных Callback нет' }),
    ).resolves.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Восстановить из копии' }));
    const dialog = await screen.findByRole('dialog', { name: 'Резервная копия' });
    expect(within(dialog).getByRole('tab', { name: 'Восстановить' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    await user.click(screen.getByRole('link', { name: 'Начать заново' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/start'));
  });
});
