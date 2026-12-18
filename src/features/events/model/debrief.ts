import { createStore, useStore } from '@/shared/lib/store';

export type How = 'good' | 'unsure' | 'bad';

/** F-18: what the user wrote down after an interview. Kept as career memory: the next prep starts from it. */
export interface Debrief {
  appId: string;
  company: string;
  /** The interview's date, or when the debrief was written if there was none. */
  at: string;
  how: How;
  /** What they asked, one question per line. */
  asked: string;
  /** Where it was hard. The next prep brings these back. */
  stuck: string;
  /** What to prepare differently next time. */
  next: string;
}

export const debriefStore = createStore<{ list: Debrief[] }>({ list: [] }, 'debriefs');
export const useDebriefs = () => useStore(debriefStore, (s) => s.list);

/** One debrief per application: writing again updates it, so «Как прошло?» and the full debrief are the same record. */
export function saveDebrief(d: Partial<Debrief> & Pick<Debrief, 'appId' | 'company'>) {
  debriefStore.set((s) => {
    const old = s.list.find((x) => x.appId === d.appId);
    const merged: Debrief = { at: new Date().toISOString(), how: 'unsure', asked: '', stuck: '', next: '', ...old, ...d };
    return { list: [merged, ...s.list.filter((x) => x.appId !== d.appId)] };
  });
}

export const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);
