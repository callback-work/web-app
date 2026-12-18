import { createStore, useStore } from '@/shared/lib/store';
import { notify } from './notify';

/** N-02, F-47: what to send and when. `silenceDays` is also the F-12 rule: after so many days without a reply the application comes back to Today. */
export interface NotifyPrefs {
  invite: boolean; deadlines: boolean; rejects: boolean; week: boolean; fresh: boolean; silence: boolean;
  silenceDays: number;
  /** Quiet hours, «HH:MM». They may wrap midnight: 22:00–09:00. */
  from: string; to: string;
}
export type NotifyKind = 'invite' | 'deadlines' | 'rejects' | 'week' | 'fresh' | 'silence';

export const notifyPrefs = createStore<NotifyPrefs>(
  { invite: true, deadlines: true, rejects: false, week: true, fresh: true, silence: true, silenceDays: 7, from: '22:00', to: '09:00' }, 'notify',
);
export const useNotifyPrefs = <S,>(select: (s: NotifyPrefs) => S) => useStore(notifyPrefs, select);
export const setNotifyPrefs = (patch: Partial<NotifyPrefs>) => notifyPrefs.set((s) => ({ ...s, ...patch }));

export function inQuietHours(p: Pick<NotifyPrefs, 'from' | 'to'>, now = new Date()) {
  const min = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const t = now.getHours() * 60 + now.getMinutes();
  const from = min(p.from); const to = min(p.to);
  return from <= to ? t >= from && t < to : t >= from || t < to;
}

/** A notification of a kind the user wants, outside quiet hours. Whatever isn't sent is still waiting in Today. */
export function notifyIf(kind: NotifyKind, title: string, body: string): boolean {
  const p = notifyPrefs.get();
  if (!p[kind] || inQuietHours(p)) return false;
  return notify(title, body);
}
