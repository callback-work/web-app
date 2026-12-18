import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

async function open(path: string) {
  vi.resetModules();
  indexedDB = new IDBFactory();
  await (await import('@/app/data')).openData();
  const { renderApp } = await import('@/test/app');
  return renderApp(path);
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('offline'))),
  );
});

describe('HelpPage', () => {
  it('lists the FAQ and expands an answer', async () => {
    const { user } = await open('/help');
    expect(await screen.findByRole('heading', { level: 1, name: 'Помощь' })).toBeInTheDocument();
    const faq = screen.getByRole('region', { name: 'Частые вопросы' });
    const q = within(faq).getByRole('button', { name: /Как отменить подписку/ });
    await user.click(q);
    await waitFor(() => expect(q).toHaveAttribute('aria-expanded', 'true'));
    expect(within(faq).getByText(/кнопка «Отменить подписку»/)).toBeInTheDocument();
  });

  it('filters questions by the search text across answers', async () => {
    const { user } = await open('/help');
    const search = await screen.findByRole('searchbox', { name: 'Поиск по ответам' });
    await user.type(search, 'резервную');
    const faq = screen.getByRole('region', { name: 'Частые вопросы' });
    await waitFor(() =>
      expect(within(faq).queryByText('Почему статус не обновился?')).not.toBeInTheDocument(),
    );
    expect(within(faq).getByText('Как перенести данные в другой браузер')).toBeInTheDocument();
    await user.clear(search);
    expect(await within(faq).findByText('Почему статус не обновился?')).toBeInTheDocument();
  });

  it('offers support with the question prefilled when nothing is found', async () => {
    const { user, router } = await open('/help');
    await user.type(
      await screen.findByRole('searchbox', { name: 'Поиск по ответам' }),
      'квантовый компьютер',
    );
    expect(await screen.findByText('Ничего не нашлось')).toBeInTheDocument();
    const empty = screen.getByText('Ничего не нашлось').closest('section')!;
    await user.click(
      within(empty as HTMLElement).getByRole('button', { name: 'Написать в поддержку' }),
    );
    await waitFor(() => expect(router.state.location.search).toMatchObject({ support: true }));
    const dialog = await screen.findByRole('dialog', { name: 'Написать в поддержку' });
    expect(within(dialog).getByLabelText('Что случилось')).toHaveValue('квантовый компьютер');
    expect(within(dialog).getByLabelText('Почта для ответа')).toHaveValue('v.dodonov@gmail.com');
    expect(within(dialog).getByText('Номер платежа 48213 уже подставлен.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Отправить' }));
    expect(await screen.findByText('Отправили')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('support'));
  });

  it('requires a message and keeps the draft between openings', async () => {
    const { user } = await open('/help?support=true');
    const dialog = await screen.findByRole('dialog', { name: 'Написать в поддержку' });
    const text = within(dialog).getByLabelText('Что случилось');
    expect(text).toHaveValue('');
    await user.click(within(dialog).getByRole('button', { name: 'Отправить' }));
    expect(await within(dialog).findByText('Опишите, что случилось')).toBeInTheDocument();
    await user.type(text, 'Не приходят статусы');
    const { readStored } = await import('@/shared/lib/storage');
    await waitFor(() => expect(readStored('supportDraft', '')).toBe('Не приходят статусы'));
    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Написать в поддержку' }),
      ).not.toBeInTheDocument(),
    );
    await user.click(screen.getAllByRole('button', { name: 'Написать в поддержку' })[0]);
    const again = await screen.findByRole('dialog', { name: 'Написать в поддержку' });
    expect(within(again).getByLabelText('Что случилось')).toHaveValue('Не приходят статусы');
  });

  it('queues the message when offline', async () => {
    const { user } = await open('/help?support=true');
    const { setDemo } = await import('@/shared/lib/demo');
    setDemo({ screen: 'offline' });
    const dialog = await screen.findByRole('dialog', { name: 'Написать в поддержку' });
    expect(await within(dialog).findByText(/Нет сети/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Что случилось'), 'Вопрос');
    await user.click(within(dialog).getByRole('button', { name: 'Отправить, когда будет сеть' }));
    expect(
      await screen.findByText('Сообщение в очереди, уйдёт, когда появится сеть'),
    ).toBeInTheDocument();
  });
});

describe('AboutSettings', () => {
  it('shows the version and opens documents in a dialog', async () => {
    const { user } = await open('/settings/about');
    expect(await screen.findByText('Версия 0.7.0')).toBeInTheDocument();
    expect(screen.getByText(/Новая версия не работает со старым расширением/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Лицензии/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Лицензии' });
    expect(within(dialog).getByText(/Callback собран на открытых библиотеках/)).toBeInTheDocument();
    await user.click(within(dialog).getAllByRole('button', { name: 'Закрыть' }).at(-1)!);
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Лицензии' })).not.toBeInTheDocument(),
    );
  });

  it('announces a new version when the demo flag is on', async () => {
    const { router } = await open('/today');
    const { setDemo } = await import('@/shared/lib/demo');
    setDemo({ newVersion: true, extension: true });
    await router.navigate({ to: '/settings/about' });
    expect(await screen.findByText('Вышла версия 0.8.0')).toBeInTheDocument();
    expect(
      screen.queryByText(/Новая версия не работает со старым расширением/),
    ).not.toBeInTheDocument();
  });
});
