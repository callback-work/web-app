import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

async function open(path: string, extension = false) {
  vi.resetModules();
  indexedDB = new IDBFactory();
  const { openData } = await import('@/app/data');
  await openData();
  const { setDemo } = await import('@/shared/lib/demo');
  setDemo({ extension });
  const { renderApp } = await import('@/test/app');
  return renderApp(path);
}

const stored = async () => {
  const { readStored } = await import('@/shared/lib/storage');
  return readStored<{
    on: string[];
    setup: Record<
      string,
      { imports: string[]; channels?: string[]; keywords?: string[]; place?: string }
    >;
  }>('sources', { on: [], setup: {} });
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('offline');
    }),
  );
});

describe('SourcesSettings', () => {
  it('lists boards by region and asks for the extension', async () => {
    await open('/settings/sources');
    await expect(
      screen.findByText('Источники работают через расширение для браузера.'),
    ).resolves.toBeInTheDocument();
    const ru = screen.getByRole('region', { name: 'Россия и СНГ' });
    expect(within(ru).getByRole('button', { name: /hh\.ru/ })).toBeInTheDocument();
    expect(within(ru).getByRole('button', { name: /Telegram-каналы/ })).toBeInTheDocument();
    const world = screen.getByRole('region', { name: 'Международные' });
    expect(within(world).getByRole('button', { name: /LinkedIn/ })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Подключено' })).not.toBeInTheDocument();
  });

  it('connects Telegram channels, then disconnects and undoes it', async () => {
    const { user } = await open('/settings/sources');
    await user.click(await screen.findByRole('button', { name: /Telegram-каналы/ }));
    const dialog = await screen.findByRole('dialog', { name: /Подключить Telegram-каналы/ });
    const next = within(dialog).getByRole('button', { name: 'Дальше' });
    expect(next).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Канал'), 't.me/juniorjobs{Enter}');
    await expect(within(dialog).findByText('@juniorjobs')).resolves.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Слова в посте'), 'аналитик');
    await user.click(next);
    await expect(
      within(dialog).findByText('Будем проверять 1 канал раз в час'),
    ).resolves.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Подключить' }));
    await expect(screen.findByText('Telegram-каналы подключён')).resolves.toBeInTheDocument();
    const saved = await stored();
    expect(saved.setup.telegram).toMatchObject({
      channels: ['@juniorjobs'],
      keywords: ['аналитик'],
    });
    const connected = await screen.findByRole('region', { name: 'Подключено' });
    expect(within(connected).getByText('Работает')).toBeInTheDocument();
    expect(within(connected).getByText(/1 канал/)).toBeInTheDocument();

    await user.click(within(connected).getByRole('button', { name: /Telegram-каналы/ }));
    const manage = await screen.findByRole('dialog', { name: /Telegram-каналы/ });
    expect(within(manage).getByText('@juniorjobs')).toBeInTheDocument();
    await user.click(within(manage).getByRole('button', { name: 'Отключить' }));
    await expect(screen.findByText('Telegram-каналы отключён')).resolves.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Подключено' })).not.toBeInTheDocument(),
    );
    const off = await stored();
    expect(off.on).toStrictEqual([]);
    await user.click(screen.getByRole('button', { name: 'Отменить', hidden: true }));
    await expect(screen.findByRole('region', { name: 'Подключено' })).resolves.toBeInTheDocument();
    const undone = await stored();
    expect(undone.on).toStrictEqual(['telegram']);
  });

  it('requires a visible login on hh.ru before choosing imports', async () => {
    const { user } = await open('/settings/sources');
    await user.click(await screen.findByRole('button', { name: /hh\.ru/ }));
    const dialog = await screen.findByRole('dialog', { name: /Подключить hh\.ru/ });
    const next = within(dialog).getByRole('button', { name: 'Дальше' });
    expect(next).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Проверить вход' }));
    await expect(
      within(dialog).findByText(
        'Вход не видно: нужно расширение Callback в этом браузере.',
        {},
        { timeout: 2000 },
      ),
    ).resolves.toBeInTheDocument();
    expect(next).toBeDisabled();
  });

  it('connects hh.ru with the extension and chosen imports', async () => {
    const { user } = await open('/settings/sources', true);
    await expect(screen.findByRole('region', { name: 'Источники' })).resolves.toBeInTheDocument();
    expect(
      screen.queryByText('Источники работают через расширение для браузера.'),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /hh\.ru/ }));
    const dialog = await screen.findByRole('dialog', { name: /Подключить hh\.ru/ });
    await user.click(within(dialog).getByRole('button', { name: 'Проверить вход' }));
    await expect(
      within(dialog).findByText('Вход на hh.ru найден', {}, { timeout: 2000 }),
    ).resolves.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Дальше' }));
    await user.click(await within(dialog).findByRole('checkbox', { name: /Автопоиски/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Дальше' }));
    await expect(
      within(dialog).findByText('Перенесём отклики с hh.ru в трекер'),
    ).resolves.toBeInTheDocument();
    expect(
      within(dialog).queryByText('Добавим ваши автопоиски в фильтры подборки'),
    ).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Назад' }));
    await expect(
      within(dialog).findByRole('checkbox', { name: /Автопоиски/ }),
    ).resolves.not.toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Дальше' }));
    await user.click(within(dialog).getByRole('button', { name: 'Подключить' }));
    await expect(screen.findByText('hh.ru подключён')).resolves.toBeInTheDocument();
    const saved = await stored();
    expect(saved.setup.hh.imports).toStrictEqual(['resume', 'applications']);
  });
});
