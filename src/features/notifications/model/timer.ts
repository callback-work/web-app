import { createStore } from '@/shared/lib/store';
import { currentReminders } from './reminders';
import type { Reminder } from './reminders';
import { notify } from './notify';

const fired = createStore<{ ids: string[] }>({ ids: [] }, 'notify-fired');
const markFired = (ids: string[]) =>
  fired.set((s) => ({ ids: [...s.ids, ...ids.filter((id) => !s.ids.includes(id))].slice(-300) }));

export function startReminders() {
  let known: Reminder[] = currentReminders();
  const opened = Date.now();
  markFired(known.filter((r) => Date.parse(r.at) <= opened).map((r) => r.id));
  const tick = () => {
    const now = Date.now();
    const done = new Set(fired.get().ids);
    const due = known.filter(
      (r) =>
        !done.has(r.id) &&
        Date.parse(r.at) <= now &&
        Date.parse(r.at) >= opened &&
        now < Date.parse(r.until),
    );
    for (const r of due) {
      notify(r.title, r.body, r.path);
    }
    if (due.length > 0) {
      markFired(due.map((r) => r.id));
    }
    known = currentReminders(new Date(opened));
  };
  setInterval(tick, 30_000);
}
