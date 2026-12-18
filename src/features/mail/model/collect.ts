import { createStore, useStore } from '@/shared/lib/store';
import { helper, mailErrorCode } from './helper';
import type { Cursor, MailErrorCode } from './helper';
import { markChecked, mailStore, setMailStatus } from './store';
import { processLetters } from './process';

export const HISTORY_DAYS = 90;

export type CollectStatus = 'idle' | 'run' | 'done' | 'stopped' | 'failed' | 'empty';
export interface CollectState {
  status: CollectStatus;
  read: number;
  total: number;
  apps: string[];
  review: number;
  error?: MailErrorCode;
  cursor?: Cursor;
}

const initial: CollectState = { status: 'idle', read: 0, total: 0, apps: [], review: 0 };

export const collectStore = createStore<CollectState>(initial);
export const useCollect = <S>(select: (s: CollectState) => S) => useStore(collectStore, select);

let stopping = false;

async function run(after: Cursor | undefined) {
  const { address } = mailStore.get();
  let cursor = after;
  stopping = false;
  try {
    for (;;) {
      const page = await helper.fetch(address, cursor, HISTORY_DAYS);
      collectStore.set((s) => ({
        ...s,
        total: Math.max(s.total, s.read + page.letters.length + page.remaining),
      }));
      await processLetters(page.letters, (step) =>
        collectStore.set((s) => ({
          ...s,
          read: s.read + 1,
          apps: step.app && !s.apps.includes(step.app) ? [...s.apps, step.app] : s.apps,
          review: s.review + (step.review ? 1 : 0),
        })),
      );
      const next = page.cursor;
      cursor = next;
      collectStore.set((s) => ({ ...s, cursor: next }));
      mailStore.set((m) => ({ ...m, history: 'partial', historyCursor: next }));
      if (!page.more || stopping) {
        break;
      }
    }
    helper.watch(address, cursor);
    markChecked();
    mailStore.set((m) => ({
      ...m,
      history: 'done',
      historyCursor: undefined,
      historyAt: new Date().toISOString(),
    }));
    collectStore.set((s) => ({
      ...s,
      status: stopping ? 'stopped' : s.apps.length + s.review === 0 && !after ? 'empty' : 'done',
    }));
  } catch (error_) {
    const error = mailErrorCode(error_);
    if (error === 'auth') {
      setMailStatus('expired');
    }
    collectStore.set((s) => ({ ...s, status: 'failed', error }));
  }
}

export function collectHistory() {
  if (collectStore.get().status === 'run') {
    return;
  }
  const { history, historyCursor } = mailStore.get();
  collectStore.set({ ...initial, status: 'run' });
  void run(history === 'partial' ? historyCursor : undefined);
}

export function resumeCollect() {
  const s = collectStore.get();
  if (s.status === 'run') {
    return;
  }
  collectStore.set({ ...s, status: 'run', error: undefined });
  void run(s.cursor);
}

export function stopCollect() {
  stopping = true;
}
