import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { MockInstance } from 'vitest';
import type { Letter, Page } from './helper';
import type { Outcome, Step } from './process';

const NONE: Outcome = { read: 0, apps: [], review: 0 };
const processLetters = vi.fn<(letters: Letter[], onStep?: (s: Step) => void) => Promise<Outcome>>();
vi.mock(import('./process'), () => ({
  processLetters: async (l: Letter[], s?: (x: Step) => void) => processLetters(l, s),
}));

const { collectHistory, collectStore, resumeCollect, stopCollect, HISTORY_DAYS } =
  await import('./collect');
const { helper, MailError } = await import('./helper');
const { mailStore } = await import('./store');

const ADDRESS = 'test.person@example.com';
const letters = (n: number, from = 0): Letter[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${from + i}`,
    from: { address: 'hr@x.example' },
    subject: 's',
    text: 't',
  }));
const page = (p: Partial<Page>): Page => ({
  letters: [],
  cursor: { validity: 1, uid: 0 },
  more: false,
  remaining: 0,
  ...p,
});
const settled = async () => vi.waitFor(() => expect(collectStore.get().status).not.toBe('run'));

let fetch: MockInstance<typeof helper.fetch>;
let watch: MockInstance<typeof helper.watch>;

beforeEach(() => {
  collectStore.set({ status: 'idle', read: 0, total: 0, apps: [], review: 0 });
  mailStore.set({ status: 'connected', address: ADDRESS, lastCheck: '', history: 'none' });
  processLetters.mockReset().mockImplementation(async (ls, onStep) => {
    for (const _ of ls) {
      onStep?.({});
    }
    return NONE;
  });
  fetch = vi.spyOn(helper, 'fetch');
  watch = vi.spyOn(helper, 'watch').mockImplementation(() => {});
});

describe('collectHistory', () => {
  it('reads all pages, counts progress and finishes the history', async () => {
    fetch
      .mockResolvedValueOnce(
        page({ letters: letters(2), cursor: { validity: 1, uid: 2 }, more: true, remaining: 3 }),
      )
      .mockResolvedValueOnce(
        page({
          letters: letters(3, 2),
          cursor: { validity: 1, uid: 5 },
          more: false,
          remaining: 0,
        }),
      );
    processLetters
      .mockImplementationOnce(async (_l, onStep) => {
        onStep?.({ app: 'a1' });
        onStep?.({ review: true });
        return NONE;
      })
      .mockImplementationOnce(async (_l, onStep) => {
        onStep?.({ app: 'a1' });
        onStep?.({ app: 'a2' });
        onStep?.({});
        return NONE;
      });
    collectHistory();
    expect(collectStore.get().status).toBe('run');
    await settled();
    expect(fetch).toHaveBeenNthCalledWith(1, ADDRESS, undefined, HISTORY_DAYS);
    expect(fetch).toHaveBeenNthCalledWith(2, ADDRESS, { validity: 1, uid: 2 }, HISTORY_DAYS);
    expect(collectStore.get()).toMatchObject({
      status: 'done',
      read: 5,
      total: 5,
      apps: ['a1', 'a2'],
      review: 1,
      cursor: { validity: 1, uid: 5 },
    });
    expect(watch).toHaveBeenCalledWith(ADDRESS, { validity: 1, uid: 5 });
    const m = mailStore.get();
    expect(m).toMatchObject({ history: 'done', historyCursor: undefined });
    expect(m.historyAt?.length).toBeGreaterThan(0);
    expect(m.lastCheck.length).toBeGreaterThan(0);
  });

  it('saves the cursor after each page as partial history', async () => {
    let release!: () => void;
    fetch
      .mockResolvedValueOnce(
        page({ letters: letters(1), cursor: { validity: 1, uid: 1 }, more: true, remaining: 1 }),
      )
      .mockImplementationOnce(
        async () =>
          new Promise((resolve) => {
            release = () => resolve(page({ cursor: { validity: 1, uid: 2 } }));
          }),
      );
    collectHistory();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(mailStore.get()).toMatchObject({
      history: 'partial',
      historyCursor: { validity: 1, uid: 1 },
    });
    release();
    await settled();
  });

  it('is empty only on a fresh run without findings', async () => {
    fetch.mockResolvedValue(page({ letters: letters(2) }));
    collectHistory();
    await settled();
    expect(collectStore.get().status).toBe('empty');
  });

  it('resumes a partial history from its cursor and is done even without findings', async () => {
    mailStore.set((m) => ({ ...m, history: 'partial', historyCursor: { validity: 7, uid: 40 } }));
    fetch.mockResolvedValue(page({ letters: letters(1), cursor: { validity: 7, uid: 41 } }));
    collectHistory();
    await settled();
    expect(fetch).toHaveBeenCalledWith(ADDRESS, { validity: 7, uid: 40 }, HISTORY_DAYS);
    expect(collectStore.get().status).toBe('done');
  });

  it('ignores the stored cursor when history is not partial', async () => {
    mailStore.set((m) => ({ ...m, history: 'none', historyCursor: { validity: 7, uid: 40 } }));
    fetch.mockResolvedValue(page({}));
    collectHistory();
    await settled();
    expect(fetch).toHaveBeenCalledWith(ADDRESS, undefined, HISTORY_DAYS);
  });

  it('does nothing while already running', async () => {
    fetch.mockResolvedValue(page({}));
    collectHistory();
    collectHistory();
    await settled();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('stops after the current page and still marks history done', async () => {
    fetch.mockImplementation(async () => {
      stopCollect();
      return page({
        letters: letters(1),
        more: true,
        remaining: 10,
        cursor: { validity: 1, uid: 1 },
      });
    });
    collectHistory();
    await settled();
    expect(fetch).toHaveBeenCalledOnce();
    expect(collectStore.get().status).toBe('stopped');
    expect(mailStore.get().history).toBe('done');
    expect(watch).toHaveBeenCalledWith(ADDRESS, { validity: 1, uid: 1 });
  });

  it('fails on auth error and marks mail as expired', async () => {
    fetch.mockRejectedValue(new MailError('auth'));
    collectHistory();
    await settled();
    expect(collectStore.get()).toMatchObject({ status: 'failed', error: 'auth' });
    expect(mailStore.get().status).toBe('expired');
    expect(watch).not.toHaveBeenCalled();
  });

  it('fails on other errors without touching the mail status', async () => {
    fetch.mockRejectedValue(new Error('boom'));
    collectHistory();
    await settled();
    expect(collectStore.get()).toMatchObject({ status: 'failed', error: 'internal' });
    expect(mailStore.get().status).toBe('connected');
  });
});

describe('resumeCollect', () => {
  it('continues from the last page cursor and clears the error', async () => {
    fetch
      .mockResolvedValueOnce(
        page({ letters: letters(2), cursor: { validity: 1, uid: 2 }, more: true, remaining: 2 }),
      )
      .mockRejectedValueOnce(new MailError('timeout'));
    collectHistory();
    await settled();
    expect(collectStore.get()).toMatchObject({ status: 'failed', error: 'timeout', read: 2 });
    fetch.mockResolvedValueOnce(page({ letters: letters(2, 2), cursor: { validity: 1, uid: 4 } }));
    resumeCollect();
    expect(collectStore.get().error).toBeUndefined();
    await settled();
    expect(fetch).toHaveBeenLastCalledWith(ADDRESS, { validity: 1, uid: 2 }, HISTORY_DAYS);
    expect(collectStore.get()).toMatchObject({ status: 'done', read: 4 });
  });

  it('does nothing while running', async () => {
    fetch.mockResolvedValue(page({}));
    collectHistory();
    resumeCollect();
    await settled();
    expect(fetch).toHaveBeenCalledOnce();
  });
});
