import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { act, screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';

async function boot(path: string) {
  vi.resetModules();
  return renderApp(path);
}

const settle = async () =>
  new Promise((resolve) => {
    setTimeout(resolve, 50);
  });

describe('onboarding', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
  });

  it('asks for consent before connecting mail and remembers it', async () => {
    const { router, user } = await boot('/start');
    await user.click(await screen.findByRole('button', { name: 'Подключить почту' }));
    const dialog = await screen.findByRole('dialog', { name: 'Перед началом' });
    expect(within(dialog).getByText(/хранятся в вашем браузере/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Принимаю и продолжаю' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mail/connect'));
    const { readStored } = await import('@/shared/lib/storage');
    expect(readStored('onboarding', { consent: false })).toMatchObject({ consent: true });
  });

  it('closes the consent dialog without consent on cancel', async () => {
    const { router, user } = await boot('/start');
    await user.click(await screen.findByRole('button', { name: 'Добавить резюме' }));
    const dialog = await screen.findByRole('dialog', { name: 'Перед началом' });
    await user.click(within(dialog).getByRole('button', { name: 'Закрыть' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Перед началом' })).not.toBeInTheDocument(),
    );
    expect(router.state.location.pathname).toBe('/start');
    const { readStored } = await import('@/shared/lib/storage');
    expect(readStored('onboarding', { consent: false })).toMatchObject({ consent: false });
  });

  it('skips the consent dialog once consent is given', async () => {
    let app = await boot('/start');
    await app.user.click(await screen.findByRole('button', { name: 'Подключить почту' }));
    await app.user.click(await screen.findByRole('button', { name: 'Принимаю и продолжаю' }));
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/mail/connect'));
    await settle();
    app.unmount();
    app = await boot('/start');
    await app.user.click(await screen.findByRole('button', { name: 'Добавить резюме' }));
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/resumes'));
    expect(app.router.state.location.search).toMatchObject({ add: true });
    expect(screen.queryByRole('dialog', { name: 'Перед началом' })).not.toBeInTheDocument();
  });

  it('opens the sample space from the start page', async () => {
    const { user } = await boot('/start');
    await user.click(await screen.findByRole('button', { name: 'Посмотреть на примере' }));
    expect(window.localStorage.getItem('callback:space')).toBe('sample');
    expect(window.location.hash).toBe('#/today');
  });

  it('opens the sample space from the consent dialog', async () => {
    const { user } = await boot('/start?consent=true');
    const dialog = await screen.findByRole('dialog', { name: 'Перед началом' });
    await user.click(within(dialog).getByRole('button', { name: 'Посмотреть на примере' }));
    expect(window.localStorage.getItem('callback:space')).toBe('sample');
  });

  it('offers restoring from a backup', async () => {
    const { user } = await boot('/start?restore=true');
    await expect(screen.findByText('Есть резервная копия?')).resolves.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Восстановить из копии' }));
    const dialog = await screen.findByRole('dialog', { name: 'Резервная копия' });
    expect(within(dialog).getByRole('tab', { name: 'Восстановить' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('disables mail when offline', async () => {
    await boot('/start');
    await screen.findByRole('heading', { name: 'С чего начнём?' });
    const { setDemo } = await import('@/shared/lib/demo');
    act(() => setDemo({ screen: 'offline' }));
    await expect(screen.findByText(/Нет сети. Почту подключим/)).resolves.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Подключить почту' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Добавить резюме' })).toBeEnabled();
    act(() => setDemo({ screen: 'normal' }));
  });
});

describe('sample space', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
  });

  it('shows the sample bar with seeded data and leaves it for own data', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    const { user } = await boot('/today');
    await expect(screen.findByText('Это пример. Данные вымышленные')).resolves.toBeInTheDocument();
    const { db } = await import('@/shared/api/db');
    expect(db.applications.length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Начать со своими данными' }));
    expect(window.localStorage.getItem('callback:space')).toBeNull();
    expect(window.location.hash).toBe('#/start');
  });

  it('switches to the sample space and back without mixing data', async () => {
    let app = await boot('/start');
    await screen.findByRole('heading', { name: 'С чего начнём?' });
    await app.user.click(screen.getByRole('button', { name: 'Посмотреть на примере' }));
    app.unmount();
    app = await boot('/today');
    await expect(screen.findByText('Это пример. Данные вымышленные')).resolves.toBeInTheDocument();
    let { db } = await import('@/shared/api/db');
    expect(db.applications.some((a) => a.company === 'Финтех Плюс')).toBe(true);
    const withSample = await indexedDB.databases();
    expect(withSample.map((d) => d.name)).toContain('callback-sample');
    await app.user.click(screen.getByRole('button', { name: 'Начать со своими данными' }));
    app.unmount();
    app = await boot('/start');
    await expect(
      screen.findByRole('heading', { name: 'С чего начнём?' }),
    ).resolves.toBeInTheDocument();
    ({ db } = await import('@/shared/api/db'));
    expect(db.applications).toStrictEqual([]);
    expect(screen.queryByText('Это пример. Данные вымышленные')).not.toBeInTheDocument();
    await waitFor(async () => {
      const left = await indexedDB.databases();
      expect(left.map((d) => d.name)).not.toContain('callback-sample');
    });
  });
});
