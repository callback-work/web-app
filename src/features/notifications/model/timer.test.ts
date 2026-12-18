import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Reminder } from './reminders';

const mocks = vi.hoisted(() => ({
  list: [] as Reminder[],
  notify: vi.fn<(title: string, body: string, path?: string) => boolean>(() => true),
  calls: [] as Array<Date | undefined>,
}));
vi.mock(import('./reminders'), () => ({
  currentReminders: (now?: Date) => {
    mocks.calls.push(now);
    return mocks.list;
  },
}));
vi.mock(import('./notify'), () => ({ notify: mocks.notify }));

const START = new Date('2026-12-18T12:00:00.000Z').getTime();
const r = (id: string, inSec: number, forSec = 3600): Reminder => ({
  id,
  at: new Date(START + inSec * 1000).toISOString(),
  until: new Date(START + (inSec + forSec) * 1000).toISOString(),
  title: `t-${id}`,
  body: `b-${id}`,
  path: `/p/${id}`,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  mocks.list = [];
  mocks.calls = [];
  mocks.notify.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('startReminders', () => {
  it('fires due reminders once, skipping ones from before the tab opened and expired ones', async () => {
    const { startReminders } = await import('./timer');
    mocks.list = [r('past', -60), r('soon', 45), r('later', 600), r('short', 35, 10)];
    startReminders();
    vi.advanceTimersByTime(30_000);
    expect(mocks.notify).not.toHaveBeenCalled();
    vi.advanceTimersByTime(30_000);
    expect(mocks.notify).toHaveBeenCalledOnce();
    expect(mocks.notify).toHaveBeenCalledWith('t-soon', 'b-soon', '/p/soon');
    vi.advanceTimersByTime(60_000);
    expect(mocks.notify).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(600_000);
    expect(mocks.notify.mock.calls.map((c) => (c as unknown[])[0])).toStrictEqual([
      't-soon',
      't-later',
    ]);
    expect(mocks.calls[0]).toBeUndefined();
    expect(mocks.calls.slice(1).every((d) => d?.getTime() === START)).toBe(true);
  });

  it('does not fire again after a restart', async () => {
    vi.resetModules();
    const { startReminders } = await import('./timer');
    mocks.list = [r('once', 20)];
    startReminders();
    vi.advanceTimersByTime(30_000);
    expect(mocks.notify).toHaveBeenCalledOnce();
    startReminders();
    vi.advanceTimersByTime(60_000);
    expect(mocks.notify).toHaveBeenCalledOnce();
  });
});
