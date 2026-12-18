import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/app/i18n';
import { mailStore } from '../model/store';
import type { Letter } from '../model/helper';
import { fakeExtension } from '../test/fakeExtension';
import type { FakeExtension } from '../test/fakeExtension';
import { LetterDialog, OpenLetterButton } from './LetterView';

const ADDRESS = 'test.person@example.com';
const letter = (p: Partial<Letter> = {}): Letter => ({
  id: 'm1',
  from: { name: 'Ирина', address: 'hr@alfa.example' },
  subject: 'Приглашение на собеседование',
  text: 'Ждём вас в четверг',
  ...p,
});
let ext: FakeExtension | null = null;

const wrap = (ui: ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {ui}
    </QueryClientProvider>,
  );
const frame = () => screen.getByTitle<HTMLIFrameElement>('Текст письма');

beforeEach(() => {
  mailStore.set({ status: 'connected', address: ADDRESS, lastCheck: '', history: 'done' });
});

afterEach(() => {
  ext?.stop();
  ext = null;
});

describe('LetterDialog', () => {
  it('loads a plain letter from the mailbox', async () => {
    let send: (v: unknown) => void = () => {};
    ext = fakeExtension({
      get: async () =>
        new Promise((resolve) => {
          send = resolve;
        }),
    });
    wrap(<LetterDialog id="m1" open onClose={() => {}} />);
    await expect(screen.findByText('Открываем письмо из ящика')).resolves.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Письмо' })).toBeInTheDocument();
    await waitFor(() => expect(ext!.calls).toHaveLength(1));
    expect(ext.calls[0]).toStrictEqual({ type: 'get', address: ADDRESS, id: 'm1' });
    send({ ok: true, letter: letter({ date: '2026-12-10T12:00:00.000Z' }) });
    await expect(screen.findByText('Ждём вас в четверг')).resolves.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Приглашение на собеседование' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Ирина <hr@alfa\.example> · /)).toBeInTheDocument();
    expect(screen.queryByTitle('Текст письма')).not.toBeInTheDocument();
  });

  it('names a letter without subject', async () => {
    ext = fakeExtension({
      get: () => ({
        ok: true,
        letter: letter({ subject: '', from: { address: 'hr@alfa.example' } }),
      }),
    });
    wrap(<LetterDialog id="m1" open onClose={() => {}} />);
    await expect(screen.findByRole('heading', { name: 'Без темы' })).resolves.toBeInTheDocument();
    expect(screen.getByText('hr@alfa.example')).toBeInTheDocument();
  });

  it('shows html in a sandbox and loads images only on request', async () => {
    ext = fakeExtension({
      get: () => ({
        ok: true,
        letter: letter({ html: '<p>Привет</p><img src="https://tracker.example/pixel.png">' }),
      }),
    });
    const user = userEvent.setup();
    wrap(<LetterDialog id="m1" open onClose={() => {}} />);
    await expect(
      screen.findByText('Картинки не загружены: по ним отправитель узнаёт, что письмо открыли.'),
    ).resolves.toBeInTheDocument();
    expect(frame()).toHaveAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
    expect(frame().getAttribute('srcdoc')).toContain('img-src data:"');
    expect(frame().getAttribute('srcdoc')).toContain('<p>Привет</p>');
    await user.click(screen.getByRole('button', { name: 'Показать картинки' }));
    expect(frame().getAttribute('srcdoc')).toContain('img-src https: data:');
    expect(screen.queryByText(/Картинки не загружены/)).not.toBeInTheDocument();
  });

  it('does not offer images for html without them', async () => {
    ext = fakeExtension({
      get: () => ({ ok: true, letter: letter({ html: '<p>Только текст</p>' }) }),
    });
    wrap(<LetterDialog id="m1" open onClose={() => {}} />);
    await waitFor(() => expect(frame()).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Показать картинки' })).not.toBeInTheDocument();
  });

  it('explains a missing letter and retries', async () => {
    ext = fakeExtension({ get: () => ({ error: 'gone' }) });
    const user = userEvent.setup();
    wrap(<LetterDialog id="m1" open onClose={() => {}} />);
    await expect(
      screen.findByText('Этого письма уже нет во «Входящих».'),
    ).resolves.toBeInTheDocument();
    ext.handle('get', () => ({ ok: true, letter: letter() }));
    await user.click(screen.getByRole('button', { name: 'Попробовать ещё раз' }));
    await expect(screen.findByText('Ждём вас в четверг')).resolves.toBeInTheDocument();
  });

  it('does not ask the mailbox while closed', async () => {
    ext = fakeExtension({ get: () => ({ ok: true, letter: letter() }) });
    wrap(<LetterDialog id="m1" open={false} onClose={() => {}} />);
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    expect(ext.calls).toStrictEqual([]);
  });
});

describe('OpenLetterButton', () => {
  it('opens the dialog and closes it', async () => {
    ext = fakeExtension({ get: () => ({ ok: true, letter: letter() }) });
    const user = userEvent.setup();
    wrap(<OpenLetterButton id="m1" />);
    await user.click(screen.getByRole('button', { name: 'Открыть письмо' }));
    const dialog = await screen.findByRole('dialog');
    await expect(within(dialog).findByText('Ждём вас в четверг')).resolves.toBeInTheDocument();
    await user.click(within(dialog).getAllByRole('button', { name: 'Закрыть' }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('is hidden without a letter id or without mail', () => {
    const { container, unmount } = wrap(<OpenLetterButton />);
    expect(container).toBeEmptyDOMElement();
    unmount();
    mailStore.set({ status: 'none', address: '', lastCheck: '', history: 'none' });
    expect(wrap(<OpenLetterButton id="m1" />).container).toBeEmptyDOMElement();
  });
});
