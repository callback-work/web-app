import { describe, it, expect, vi, afterEach } from 'vitest';
import { ExtensionTimeout, askExtension, postToExtension, settleExtension } from './rpc';

afterEach(() => vi.useRealTimers());

describe('rpc', () => {
  it('posts to the extension with the app marker on this origin', () => {
    const post = vi.spyOn(window, 'postMessage').mockImplementation(() => {});
    postToExtension({ type: 'mailWatch', watch: null });
    expect(post).toHaveBeenCalledWith(
      { from: 'callback-app', type: 'mailWatch', watch: null },
      location.origin,
    );
  });

  it('resolves a request when the extension settles its qid', async () => {
    const post = vi.spyOn(window, 'postMessage').mockImplementation(() => {});
    const p = askExtension<{ ok: boolean }>({ type: 'mail', req: { type: 'ping' } }, 1000);
    const sent = post.mock.calls[0][0] as { qid: string };
    expect(sent).toMatchObject({ from: 'callback-app', type: 'mail', req: { type: 'ping' } });
    expect(typeof sent.qid).toBe('string');
    settleExtension(sent.qid, { ok: true });
    await expect(p).resolves.toEqual({ ok: true });
  });

  it('gives each request its own qid', () => {
    const post = vi.spyOn(window, 'postMessage').mockImplementation(() => {});
    void askExtension({ type: 'a' }, 10).catch(() => undefined);
    void askExtension({ type: 'b' }, 10).catch(() => undefined);
    const [a, b] = post.mock.calls.map((c) => (c[0] as { qid: string }).qid);
    expect(a).not.toBe(b);
  });

  it('rejects with ExtensionTimeout and ignores a late answer', async () => {
    vi.useFakeTimers();
    const post = vi.spyOn(window, 'postMessage').mockImplementation(() => {});
    const p = askExtension({ type: 'mail' }, 500);
    const { qid } = post.mock.calls[0][0] as { qid: string };
    vi.advanceTimersByTime(500);
    await expect(p).rejects.toBeInstanceOf(ExtensionTimeout);
    expect(() => settleExtension(qid, { ok: true })).not.toThrow();
  });

  it('ignores unknown qids and settles only once', async () => {
    const post = vi.spyOn(window, 'postMessage').mockImplementation(() => {});
    settleExtension('nope', 1);
    const p = askExtension<number>({ type: 'x' }, 1000);
    const { qid } = post.mock.calls[0][0] as { qid: string };
    settleExtension(qid, 1);
    settleExtension(qid, 2);
    await expect(p).resolves.toBe(1);
  });
});
