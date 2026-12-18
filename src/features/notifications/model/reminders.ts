import type { TFunction } from 'i18next';
import { db } from '@/shared/api/db';
import { i18next } from '@/shared/i18n';
import { currentSpace } from '@/shared/lib/idb';
import type { Application } from '@/shared/model/types';
import { inQuietHours, notifyPrefs } from './prefs';
import type { NotifyPrefs } from './prefs';
import { permission } from './notify';

export interface Reminder {
  id: string;
  at: string;
  until: string;
  title: string;
  body: string;
  path: string;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const AHEAD = 30 * DAY;

function afterQuiet(at: Date, p: Pick<NotifyPrefs, 'from' | 'to'>): Date {
  if (!inQuietHours(p, at)) {
    return at;
  }
  const [h, m] = p.to.split(':').map(Number);
  const end = new Date(at);
  end.setHours(h, m, 0, 0);
  if (end <= at) {
    end.setDate(end.getDate() + 1);
  }
  return end;
}

function nextFriday(now: Date): Date {
  const d = new Date(now);
  d.setHours(18, 0, 0, 0);
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7));
  if (d <= now) {
    d.setDate(d.getDate() + 7);
  }
  return d;
}

const since = (a: Application) =>
  [a.history.at(-1)?.at, a.remindedAt]
    .filter((x): x is string => Boolean(x))
    .toSorted((x, y) => Number(x > y) - Number(x < y))
    .at(-1);

export function upcomingReminders(
  apps: Application[],
  p: NotifyPrefs,
  { t, time }: { t: TFunction; time: (d: Date) => string },
  now = new Date(),
): Reminder[] {
  const out: Reminder[] = [];
  const add = (when: Date, until: Date, r: Omit<Reminder, 'at' | 'until'>) => {
    const at = afterQuiet(when, p);
    if (at > now && at < until && at.getTime() - now.getTime() < AHEAD) {
      out.push({
        id: r.id,
        at: at.toISOString(),
        until: until.toISOString(),
        title: r.title,
        body: r.body,
        path: r.path,
      });
    }
  };
  for (const a of apps) {
    if (a.archived) {
      continue;
    }
    const path = `/tracker/${a.id}`;
    const who = [a.company, a.title].filter(Boolean).join(' · ');
    if (p.deadlines && a.testTask?.due && a.status === 'test_task') {
      const due = new Date(a.testTask.due);
      add(new Date(due.getTime() - DAY), due, {
        id: `${a.id}:test:${a.testTask.due}`,
        title: t('notifications:remind.test'),
        body: who,
        path,
      });
    }
    if (p.deadlines && a.offer?.deadline && a.status === 'offer') {
      const due = new Date(a.offer.deadline);
      add(new Date(due.getTime() - DAY), due, {
        id: `${a.id}:offer:${a.offer.deadline}`,
        title: t('notifications:remind.offer'),
        body: who,
        path,
      });
    }
    if (p.deadlines && a.interview?.at && ['invited', 'interview'].includes(a.status)) {
      const at = new Date(a.interview.at);
      add(new Date(at.getTime() - 2 * HOUR), at, {
        id: `${a.id}:interview:${a.interview.at}`,
        title: t('notifications:remind.interview', { time: time(at) }),
        body: who,
        path,
      });
    }
    const from = since(a);
    if (
      p.silence &&
      from &&
      !a.quiet &&
      !a.needsReview &&
      ['sent', 'viewed'].includes(a.status) &&
      (!a.next || ['wait', 'remind'].includes(a.next.kind))
    ) {
      const when = new Date(new Date(from).getTime() + p.silenceDays * DAY);
      add(when, new Date(when.getTime() + 2 * DAY), {
        id: `${a.id}:silence:${from}`,
        title: t('notifications:remind.silence', {
          company: a.company,
          days: t('common:days', { count: p.silenceDays }),
        }),
        body: t('notifications:remind.silenceBody'),
        path,
      });
    }
  }
  if (p.week) {
    const fri = nextFriday(now);
    add(fri, new Date(fri.getTime() + 12 * HOUR), {
      id: `week:${fri.toISOString().slice(0, 10)}`,
      title: t('notifications:remind.week'),
      body: t('notifications:remind.weekBody'),
      path: '/week',
    });
  }
  return out.toSorted((x, y) => x.at.localeCompare(y.at));
}

export function currentReminders(now = new Date()): Reminder[] {
  if (currentSpace() !== 'own' || permission() !== 'granted') {
    return [];
  }
  const fmt = new Intl.DateTimeFormat(i18next.language, { hour: '2-digit', minute: '2-digit' });
  return upcomingReminders(
    db.applications,
    notifyPrefs.get(),
    { t: i18next.t.bind(i18next), time: (d) => fmt.format(d) },
    now,
  );
}
