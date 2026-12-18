import { createStore, useStore } from '@/shared/lib/store';
import type { Board } from '@/shared/model/types';

export interface Incoming {
  source: Board;
  url: string;
  text: string;
}

export const incomingResume = createStore<Incoming | null>(null);
export const useIncomingResume = () => useStore(incomingResume, (s) => s);
