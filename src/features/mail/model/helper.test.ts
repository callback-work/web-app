import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { markPresent, presenceStore } from '@/features/extension/model/presence';
import { settleExtension } from '@/features/extension/model/rpc';
import { MailError, helper, mailErrorCode, mailErrorDetail, useHelper } from './helper';

type Req = Record<string, unknown>;
let reply: (m: Req) => unknown;
const sent: Req[] = [];

function onMessage(e: MessageEvent) {
  const m = e.data as Req;
  if (m?.from !== 'callback-app') {
    return;
  }
  sent.push(m);
  if (typeof m.qid === 'string') {
    settleExtension(m.qid, reply(m));
  }
}

beforeEach(() => {
  sent.length = 0;
  reply = () => ({ ok: true });
  presenceStore.set({ seen: false, features: [] });
  window.addEventListener('message', onMessage);
});

afterEach(() => {
  window.removeEventListener('message', onMessage);
  vi.useRealTimers();
});

describe('MailError', () => {
  it('keeps known codes and turns unknown ones into internal', () => {
    expect(new MailError('auth', 'bad password').code).toBe('auth');
    expect(new MailError('whatever').code).toBe('internal');
    expect(new MailError('auth').message).toBe('auth');
  });

  it('reads code and detail from any error', () => {
    expect(mailErrorCode(new MailError('connect', 'no route'))).toBe('connect');
    expect(mailErrorDetail(new MailError('connect', 'no route'))).toBe('no route');
    expect(mailErrorCode(new Error('x'))).toBe('internal');
    expect(mailErrorDetail(new Error('x'))).toBeUndefined();
    expect(mailErrorCode('string')).toBe('internal');
  });
});

describe('helper calls', () => {
  it('refuses without an extension that knows mail', async () => {
    markPresent('1.0.0', ['vacancy']);
    await expect(helper.ping()).rejects.toMatchObject({ code: 'noExt' });
    expect(sent).toStrictEqual([]);
  });

  it('sends a request through the extension and returns its answer', async () => {
    markPresent('2.0.0', ['vacancy', 'mail']);
    reply = (m) => ({ ok: true, address: (m.req as Req).address, host: 'imap.example.com' });
    await expect(
      helper.login('test.person@example.com', 'app-password-test'),
    ).resolves.toMatchObject({ address: 'test.person@example.com', host: 'imap.example.com' });
    expect(sent[0]).toMatchObject({
      type: 'mail',
      req: { type: 'login', address: 'test.person@example.com', password: 'app-password-test' },
    });
    expect(sent[0].req).not.toHaveProperty('host');
  });

  it('passes the host only when given', async () => {
    markPresent('2.0.0', ['mail']);
    await helper.login('test.person@example.com', 'app-password-test', 'imap.company.example');
    expect(sent[0].req).toMatchObject({ host: 'imap.company.example' });
  });

  it('turns an error reply into MailError with detail', async () => {
    markPresent('2.0.0', ['mail']);
    reply = () => ({ error: 'auth', detail: 'Invalid credentials (Failure)' });
    const e = await helper.ping().catch((error: unknown) => error);
    expect(e).toBeInstanceOf(MailError);
    expect(e).toMatchObject({ code: 'auth', detail: 'Invalid credentials (Failure)' });
  });

  it('ignores a detail that is not a string', async () => {
    markPresent('2.0.0', ['mail']);
    reply = () => ({ error: 'noHelper', detail: 42 });
    await expect(helper.ping()).rejects.toMatchObject({ code: 'noHelper', detail: undefined });
  });

  it('fetches pages with and without a cursor', async () => {
    markPresent('2.0.0', ['mail']);
    reply = () => ({
      ok: true,
      letters: [],
      cursor: { validity: 1, uid: 1 },
      more: false,
      remaining: 0,
    });
    await helper.fetch('a@b.example', undefined, 90);
    await helper.fetch('a@b.example', { validity: 1, uid: 9 }, 90);
    expect(sent[0].req).toStrictEqual({ type: 'fetch', address: 'a@b.example', sinceDays: 90 });
    expect(sent[1].req).toStrictEqual({
      type: 'fetch',
      address: 'a@b.example',
      after: { validity: 1, uid: 9 },
      sinceDays: 90,
    });
  });

  it('unwraps a letter and the check count', async () => {
    markPresent('2.0.0', ['mail']);
    const answers = {
      mailCheck: { ok: true, letters: 3 },
      mail: { ok: true, letter: { id: 'x1', subject: 'Hi' } },
    };
    reply = (m) => answers[m.type as keyof typeof answers];
    await expect(helper.get('a@b.example', 'x1')).resolves.toStrictEqual({
      id: 'x1',
      subject: 'Hi',
    });
    await expect(helper.check()).resolves.toBe(3);
    expect(sent[1]).toMatchObject({ type: 'mailCheck' });
  });

  it('times out when the extension stays silent', async () => {
    window.removeEventListener('message', onMessage);
    vi.useFakeTimers();
    markPresent('2.0.0', ['mail']);
    await Promise.all([
      expect(helper.logout('a@b.example')).rejects.toMatchObject({ code: 'timeout' }),
      vi.advanceTimersByTimeAsync(15_000),
    ]);
  });

  it('posts watch messages without waiting for an answer', async () => {
    helper.watch('a@b.example', { validity: 1, uid: 2 });
    helper.watch('a@b.example');
    helper.watch(null);
    await vi.waitFor(() => expect(sent).toHaveLength(3));
    expect(sent.map((m) => m.watch)).toStrictEqual([
      { address: 'a@b.example', cursor: { validity: 1, uid: 2 } },
      null,
      null,
    ]);
    expect(sent[0]).toMatchObject({ type: 'mailWatch' });
  });
});

describe('useHelper', () => {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      QueryClientProvider,
      { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
      children,
    );

  it('is noExt without the extension', () => {
    const { result } = renderHook(() => useHelper(), { wrapper });
    expect(result.current).toStrictEqual({ state: 'noExt' });
  });

  it('is ready with the helper version', async () => {
    markPresent('2.0.0', ['mail']);
    reply = () => ({ ok: true, version: '0.3.1', accounts: [] });
    const { result } = renderHook(() => useHelper(), { wrapper });
    expect(result.current.state).toBe('checking');
    await waitFor(() => expect(result.current).toStrictEqual({ state: 'ready', version: '0.3.1' }));
  });

  it('is missing when the helper is not installed', async () => {
    markPresent('2.0.0', ['mail']);
    reply = () => ({ error: 'noHelper' });
    const { result } = renderHook(() => useHelper(), { wrapper });
    await waitFor(() => expect(result.current.state).toBe('missing'));
  });

  it('is broken on other errors', async () => {
    markPresent('2.0.0', ['mail']);
    reply = () => ({ error: 'helper' });
    const { result } = renderHook(() => useHelper(), { wrapper });
    await waitFor(() => expect(result.current.state).toBe('broken'));
  });
});
