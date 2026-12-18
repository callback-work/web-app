import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { inQuietHours, notifyIf, notifyPrefs, setNotifyPrefs, useNotifyPrefs } from './prefs';
import { stubNotification } from './fakeNotification';

const DEFAULTS = notifyPrefs.get();
const at = (h: number, m = 0) => new Date(2026, 11, 18, h, m);

beforeEach(() => {
  notifyPrefs.set(DEFAULTS);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('defaults', () => {
  it('start with sensible values', () => {
    expect(DEFAULTS).toStrictEqual({
      invite: true,
      deadlines: true,
      rejects: false,
      week: true,
      fresh: true,
      silence: true,
      silenceDays: 7,
      from: '22:00',
      to: '09:00',
    });
  });
});

describe('inQuietHours', () => {
  it('handles a range over midnight', () => {
    const p = { from: '22:00', to: '09:00' };
    expect(inQuietHours(p, at(23))).toBe(true);
    expect(inQuietHours(p, at(3))).toBe(true);
    expect(inQuietHours(p, at(22))).toBe(true);
    expect(inQuietHours(p, at(9))).toBe(false);
    expect(inQuietHours(p, at(21, 59))).toBe(false);
    expect(inQuietHours(p, at(12))).toBe(false);
  });

  it('handles a daytime range', () => {
    const p = { from: '13:30', to: '14:00' };
    expect(inQuietHours(p, at(13, 30))).toBe(true);
    expect(inQuietHours(p, at(13, 59))).toBe(true);
    expect(inQuietHours(p, at(14))).toBe(false);
    expect(inQuietHours(p, at(13, 29))).toBe(false);
  });

  it('is never quiet for an empty range', () => {
    expect(inQuietHours({ from: '10:00', to: '10:00' }, at(10))).toBe(false);
  });
});

describe('setNotifyPrefs / useNotifyPrefs', () => {
  it('patches and notifies subscribers', () => {
    const { result } = renderHook(() => useNotifyPrefs((p) => p.silenceDays));
    act(() => setNotifyPrefs({ silenceDays: 14 }));
    expect(result.current).toBe(14);
    expect(notifyPrefs.get().invite).toBe(true);
  });
});

describe('notifyIf', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(at(12));
  });

  it('notifies when the kind is on and outside quiet hours', () => {
    const { shown } = stubNotification('granted');
    expect(notifyIf('invite', 'Приглашение', 'Студия')).toBe(true);
    expect(shown[0]).toMatchObject({ title: 'Приглашение', body: 'Студия' });
  });

  it('stays silent when the kind is off', () => {
    const { shown } = stubNotification('granted');
    expect(notifyIf('rejects', 'Отказ', 'x')).toBe(false);
    expect(shown).toHaveLength(0);
  });

  it('stays silent in quiet hours', () => {
    const { shown } = stubNotification('granted');
    vi.setSystemTime(at(23));
    expect(notifyIf('invite', 'a', 'b')).toBe(false);
    expect(shown).toHaveLength(0);
  });

  it('returns false without permission', () => {
    stubNotification('default');
    expect(notifyIf('invite', 'a', 'b')).toBe(false);
  });
});
