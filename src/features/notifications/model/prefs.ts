import { createStore, useStore } from '@/shared/lib/store';
import { notify } from './notify';

export interface NotifyPrefs {
  invite: boolean;
  deadlines: boolean;
  rejects: boolean;
  week: boolean;
  fresh: boolean;
  silence: boolean;
  silenceDays: number;
  from: string;
  to: string;
}
export type NotifyKind = 'invite' | 'deadlines' | 'rejects' | 'week' | 'fresh' | 'silence';

export const notifyPrefs = createStore<NotifyPrefs>(
  {
    invite: true,
    deadlines: true,
    rejects: false,
    week: true,
    fresh: true,
    silence: true,
    silenceDays: 7,
    from: '22:00',
    to: '09:00',
  },
  'notify',
);
export const useNotifyPrefs = <S>(select: (s: NotifyPrefs) => S) => useStore(notifyPrefs, select);
export const setNotifyPrefs = (patch: Partial<NotifyPrefs>) =>
  notifyPrefs.set((s) => ({ ...s, ...patch }));

export function inQuietHours(p: Pick<NotifyPrefs, 'from' | 'to'>, now = new Date()) {
  const min = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };
  const t = now.getHours() * 60 + now.getMinutes();
  const from = min(p.from);
  const to = min(p.to);
  return from <= to ? t >= from && t < to : t >= from || t < to;
}

export function notifyIf(kind: NotifyKind, title: string, body: string): boolean {
  const p = notifyPrefs.get();
  if (!p[kind] || inQuietHours(p)) {
    return false;
  }
  return notify(title, body);
}
