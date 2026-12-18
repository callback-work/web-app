import type { TFunction } from 'i18next';
import { db } from '@/shared/api/db';
import { i18next } from '@/shared/i18n';
import { currentSpace } from '@/shared/lib/idb';
import type { Application } from '@/shared/model/types';
import { inQuietHours, notifyPrefs, type NotifyPrefs } from './prefs';
import { permission } from './notify';

/**
 * S-04: a notification due at a set time, worked out from the tracker. The page shows it while it's open, the
 * extension when it's not. `until`: too late after that, it isn't shown at all.
 */
export interface Reminder { id: string; at: string; until: string; title: string; body: string; path: string }

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Further ahead nothing is planned: the tracker will have changed by then. */
const AHEAD = 30 * DAY;

/** Quiet hours hold a reminder until they end. */
function afterQuiet(at: Date, p: Pick<NotifyPrefs, 'from' | 'to'>): Date {
  if (!inQuietHours(p, at)) return at;
  const [h, m] = p.to.split(':').map(Number);
  const end = new Date(at);
  end.setHours(h, m, 0, 0);
  if (end <= at) end.setDate(end.getDate() + 1);
  return end;
}

/** Friday, 18:00: the week's results. */
function nextFriday(now: Date): Date {
  const d = new Date(now);
  d.setHours(18, 0, 0, 0);
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7));
  if (d <= now) d.setDate(d.getDate() + 7);
  return d;
}

const since = (a: Application) => [a.history[a.history.length - 1]?.at, a.remindedAt].filter(Boolean).sort().at(-1);

export function upcomingReminders(apps: Application[], p: NotifyPrefs, t: TFunction, time: (d: Date) => string, now = new Date()): Reminder[] {
  const out: Reminder[] = [];
  const add = (id: string, when: Date, until: Date, title: string, body: string, path: string) => {
    const at = afterQuiet(when, p);
    if (at > now && at < until && at.getTime() - now.getTime() < AHEAD) out.push({ id, at: at.toISOString(), until: until.toISOString(), title, body, path });
  };
  for (const a of apps) {
    if (a.archived) continue;
    const path = `/tracker/${a.id}`;
    const who = [a.company, a.title].filter(Boolean).join(' · ');
    if (p.deadlines && a.testTask?.due && a.status === 'test_task') {
      const due = new Date(a.testTask.due);
      add(`${a.id}:test:${a.testTask.due}`, new Date(due.getTime() - DAY), due, t('notifications:remind.test'), who, path);
    }
    if (p.deadlines && a.offer?.deadline && a.status === 'offer') {
      const due = new Date(a.offer.deadline);
      add(`${a.id}:offer:${a.offer.deadline}`, new Date(due.getTime() - DAY), due, t('notifications:remind.offer'), who, path);
    }
    if (p.deadlines && a.interview?.at && ['invited', 'interview'].includes(a.status)) {
      const at = new Date(a.interview.at);
      add(`${a.id}:interview:${a.interview.at}`, new Date(at.getTime() - 2 * HOUR), at, t('notifications:remind.interview', { time: time(at) }), who, path);
    }
    const from = since(a);
    if (p.silence && from && !a.quiet && !a.needsReview && ['sent', 'viewed'].includes(a.status) && (!a.next || ['wait', 'remind'].includes(a.next.kind))) {
      const when = new Date(new Date(from).getTime() + p.silenceDays * DAY);
      add(`${a.id}:silence:${from}`, when, new Date(when.getTime() + 2 * DAY), t('notifications:remind.silence', { company: a.company, days: t('common:days', { count: p.silenceDays }) }), t('notifications:remind.silenceBody'), path);
    }
  }
  if (p.week) {
    const fri = nextFriday(now);
    add(`week:${fri.toISOString().slice(0, 10)}`, fri, new Date(fri.getTime() + 12 * HOUR), t('notifications:remind.week'), t('notifications:remind.weekBody'), '/week');
  }
  return out.sort((x, y) => x.at.localeCompare(y.at));
}

/**
 * The user's own reminders now. None for the example, and none until the user turned notifications on in Callback:
 * the extension doesn't send what the user said «not now» to.
 */
export function currentReminders(now = new Date()): Reminder[] {
  if (currentSpace() !== 'own' || permission() !== 'granted') return [];
  const fmt = new Intl.DateTimeFormat(i18next.language, { hour: '2-digit', minute: '2-digit' });
  return upcomingReminders(db.applications, notifyPrefs.get(), i18next.t.bind(i18next) as TFunction, (d) => fmt.format(d), now);
}
