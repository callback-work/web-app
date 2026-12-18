import { createStore } from '@/shared/lib/store';
import { currentReminders, type Reminder } from './reminders';
import { notify } from './notify';

/** Reminders shown already: each once, in any tab. The last few hundred. */
const fired = createStore<{ ids: string[] }>({ ids: [] }, 'notify-fired');
const markFired = (ids: string[]) => fired.set((s) => ({ ids: [...s.ids, ...ids.filter((id) => !s.ids.includes(id))].slice(-300) }));

/**
 * S-04: while the page is open, it shows the reminders that come due; the extension shows them only while no
 * Callback tab is open. The ones due before the page opened were the extension's to show: they're skipped.
 */
export function startReminders() {
  let known: Reminder[] = currentReminders();
  const opened = Date.now();
  markFired(known.filter((r) => Date.parse(r.at) <= opened).map((r) => r.id));
  const tick = () => {
    const now = Date.now();
    const done = new Set(fired.get().ids);
    const due = known.filter((r) => !done.has(r.id) && Date.parse(r.at) <= now && Date.parse(r.at) >= opened && now < Date.parse(r.until));
    for (const r of due) notify(r.title, r.body, r.path);
    if (due.length) markFired(due.map((r) => r.id));
    // The tracker and the settings change: what's due is worked out again, from the page's opening on.
    known = currentReminders(new Date(opened));
  };
  setInterval(tick, 30_000);
}
