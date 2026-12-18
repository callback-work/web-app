import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

async function open(path: string, sample = false) {
  vi.resetModules();
  indexedDB = new IDBFactory();
  if (sample) {
    window.localStorage.setItem('callback:space', 'sample');
  }
  const { openData } = await import('@/app/data');
  await openData();
  const { renderApp } = await import('@/test/app');
  return renderApp(path);
}

const rowOf = (id: string) => screen.getByText(id).closest('li') as HTMLElement;

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('offline');
    }),
  );
});

describe('ScreensPage', () => {
  it('lists screen groups with their ids', async () => {
    await open('/screens');
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Все экраны' }),
    ).resolves.toBeInTheDocument();
    for (const g of ['Вне приложения', 'Оболочка', 'Первый запуск']) {
      expect(screen.getByRole('region', { name: g })).toBeInTheDocument();
    }
    expect(within(rowOf('S-07')).getByText('Строки состояния')).toBeInTheDocument();
  });

  it('opens a screen by its main link', async () => {
    const { user, router } = await open('/screens');
    await user.click(
      within(await screen.findByText('S-07').then((e) => e.closest('li') as HTMLElement)).getByRole(
        'button',
        { name: 'Открыть' },
      ),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/status-lines'));
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Строки состояния' }),
    ).resolves.toBeInTheDocument();
  });

  it('opens a screen in a demo state and resets states', async () => {
    const { user, router } = await open('/screens');
    await screen.findByText('W-01');
    await user.click(within(rowOf('W-01')).getByRole('button', { name: 'Сайт недоступен' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/welcome'));
    expect(router.state.location.search).toMatchObject({ state: 'down' });
    await expect(
      screen.findByRole('heading', { level: 1, name: 'Callback сейчас не открывается' }),
    ).resolves.toBeInTheDocument();
    await router.navigate({ to: '/screens' });
    await screen.findByText('S-01');
    await user.click(within(rowOf('S-01')).getByRole('button', { name: 'Нет сети' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/today'));
    const { demoStore } = await import('@/shared/lib/demo');
    expect(demoStore.get().screen).toBe('offline');
    await router.navigate({ to: '/screens' });
    await user.click(await screen.findByRole('button', { name: 'Сбросить состояния' }));
    expect(demoStore.get().screen).toBe('normal');
  });
});

describe('StatusLinesPage', () => {
  it('renders all status lines and their actions', async () => {
    const { user } = await open('/status-lines');
    await expect(
      screen.findByText('Нет сети. Трекер работает, новые письма придут позже.'),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText('Что-то пошло не так. Код ошибки EX-311.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Сохранить копию' }));
    await expect(screen.findAllByText('Сохранить копию')).resolves.toHaveLength(2);
    expect(screen.queryByText('Баннер приглашения')).not.toBeInTheDocument();
  });

  it('shows the interview banner for the sample application', async () => {
    await open('/status-lines', true);
    await expect(
      screen.findByRole('heading', { name: 'Баннер приглашения' }),
    ).resolves.toBeInTheDocument();
  });
});
