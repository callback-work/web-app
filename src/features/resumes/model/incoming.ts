import { createStore, useStore } from '@/shared/lib/store';
import type { Board } from '@/shared/model/types';

/** R-02: a resume the extension read on a board. It waits for «add a resume» to open, and is parsed only from there. */
export interface Incoming { source: Board; url: string; text: string }

/** Not kept anywhere: the extension keeps it until this page has taken it. */
export const incomingResume = createStore<Incoming | null>(null);
export const useIncomingResume = () => useStore(incomingResume, (s) => s);
