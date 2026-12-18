import { createStore, useStore } from '@/shared/lib/store';

export type How = 'good' | 'unsure' | 'bad';

export interface Debrief {
  appId: string;
  company: string;
  at: string;
  how: How;
  asked: string;
  stuck: string;
  next: string;
}

export const debriefStore = createStore<{ list: Debrief[] }>({ list: [] }, 'debriefs');
export const useDebriefs = () => useStore(debriefStore, (s) => s.list);

export function saveDebrief(d: Partial<Debrief> & Pick<Debrief, 'appId' | 'company'>) {
  debriefStore.set((s) => {
    const old = s.list.find((x) => x.appId === d.appId);
    const merged: Debrief = {
      at: new Date().toISOString(),
      how: 'unsure',
      asked: '',
      stuck: '',
      next: '',
      ...old,
      ...d,
    };
    return { list: [merged, ...s.list.filter((x) => x.appId !== d.appId)] };
  });
}

export const lines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

export interface DebriefDraft {
  how?: How;
  asked: string[];
  stuck: string[];
  next: string;
}

export const draftOf = (d?: {
  how: How;
  asked: string;
  stuck: string;
  next: string;
}): DebriefDraft => ({
  how: d?.how,
  asked: lines(d?.asked ?? ''),
  stuck: lines(d?.stuck ?? ''),
  next: d?.next ?? '',
});
