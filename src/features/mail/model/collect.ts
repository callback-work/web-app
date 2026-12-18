import { createStore, useStore } from '@/shared/lib/store';
import { helper, mailErrorCode, type Cursor, type MailErrorCode } from './helper';
import { markChecked, mailStore, setMailStatus } from './store';
import { processLetters } from './process';

export const HISTORY_DAYS = 90;

export type CollectStatus = 'idle' | 'run' | 'done' | 'stopped' | 'failed' | 'empty';
export interface CollectState { status: CollectStatus; read: number; total: number; apps: string[]; review: number; error?: MailErrorCode; cursor?: Cursor }

const initial: CollectState = { status: 'idle', read: 0, total: 0, apps: [], review: 0 };

export const collectStore = createStore<CollectState>(initial);
export const useCollect = <S,>(select: (s: CollectState) => S) => useStore(collectStore, select);

let stopping = false;

async function run(after: Cursor | undefined) {
  const { address } = mailStore.get();
  let cursor = after;
  stopping = false;
  try {
    for (;;) {
      const page = await helper.fetch(address, cursor, HISTORY_DAYS);
      const r = await processLetters(page.letters);
      cursor = page.cursor;
      collectStore.set((s) => {
        const read = s.read + page.letters.length;
        return { ...s, cursor, read, total: Math.max(s.total, read + page.remaining), apps: [...new Set([...s.apps, ...r.apps])], review: s.review + r.review };
      });
      if (!page.more || stopping) break;
    }
    helper.watch(address, cursor);
    markChecked();
    collectStore.set((s) => ({ ...s, status: stopping ? 'stopped' : s.apps.length + s.review === 0 ? 'empty' : 'done' }));
  } catch (e) {
    const error = mailErrorCode(e);
    if (error === 'auth') setMailStatus('expired');
    collectStore.set((s) => ({ ...s, status: 'failed', error }));
  }
}

export function startCollect() {
  if (collectStore.get().status === 'run') return;
  collectStore.set({ ...initial, status: 'run' });
  void run(undefined);
}

export function resumeCollect() {
  const s = collectStore.get();
  if (s.status === 'run') return;
  collectStore.set({ ...s, status: 'run', error: undefined });
  void run(s.cursor);
}

export function stopCollect() {
  stopping = true;
}
