import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Letter } from './helper';
import type { Outcome } from './process';

const processLetters = vi.fn<(letters: Letter[]) => Promise<Outcome>>();
vi.mock(import('./process'), () => ({
  processLetters: async (l: Letter[]) => processLetters(l),
}));

const { takeLetters } = await import('./incoming');
const { mailStore } = await import('./store');

const ADDRESS = 'test.person@example.com';
const letters: Letter[] = [
  { id: 'm1', from: { address: 'hr@x.example' }, subject: 's', text: 't' },
];
const out = { read: 1, apps: ['a1'], review: 0 };

beforeEach(() => {
  processLetters.mockReset().mockResolvedValue(out);
  mailStore.set({ status: 'connected', address: ADDRESS, lastCheck: '', history: 'done' });
});

describe('takeLetters', () => {
  it('processes letters for the connected address in any case', async () => {
    await expect(takeLetters('Test.Person@Example.com', letters)).resolves.toStrictEqual(out);
    expect(processLetters).toHaveBeenCalledWith(letters);
    expect(mailStore.get().lastCheck).not.toBe('');
  });

  it('ignores letters for another address, disconnected mail or a broken payload', async () => {
    await expect(takeLetters('other@example.com', letters)).resolves.toBeNull();
    await expect(takeLetters(ADDRESS, 'oops' as unknown as Letter[])).resolves.toBeNull();
    mailStore.set((m) => ({ ...m, status: 'none' }));
    await expect(takeLetters(ADDRESS, letters)).resolves.toBeNull();
    expect(processLetters).not.toHaveBeenCalled();
    expect(mailStore.get().lastCheck).toBe('');
  });

  it('brings an expired connection back', async () => {
    mailStore.set((m) => ({ ...m, status: 'expired' }));
    await takeLetters(ADDRESS, letters);
    expect(mailStore.get().status).toBe('connected');
  });

  it('runs batches one after another and survives a failure', async () => {
    const order: string[] = [];
    let release!: () => void;
    processLetters
      .mockImplementationOnce(
        async () =>
          new Promise((resolve) => {
            release = () => {
              order.push('first');
              resolve(out);
            };
          }),
      )
      .mockImplementationOnce(async () => {
        order.push('second');
        throw new Error('db');
      })
      .mockImplementationOnce(async () => {
        order.push('third');
        return out;
      });
    const a = takeLetters(ADDRESS, letters);
    const b = takeLetters(ADDRESS, letters);
    const c = takeLetters(ADDRESS, letters);
    await vi.waitFor(() => expect(processLetters).toHaveBeenCalledOnce());
    release();
    await a;
    await expect(b).rejects.toThrow('db');
    await expect(c).resolves.toStrictEqual(out);
    expect(order).toStrictEqual(['first', 'second', 'third']);
  });
});
