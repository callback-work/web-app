import { markPresent, presenceStore } from '@/features/extension/model/presence';
import type { ExtFeature } from '@/features/extension/model/presence';
import { settleExtension } from '@/features/extension/model/rpc';

type Req = Record<string, unknown>;
export type Handler = (req: Req) => unknown;

export interface FakeExtension {
  calls: Req[];
  handle: (type: string, h: Handler) => void;
  stop: () => void;
}

export function fakeExtension(
  handlers: Record<string, Handler> = {},
  features: ExtFeature[] = ['vacancy', 'mail'],
  version = '2.0.0',
): FakeExtension {
  const all: Record<string, Handler> = { ...handlers };
  const calls: Req[] = [];
  markPresent(version, features);
  const on = (e: MessageEvent) => {
    const m = e.data as Req;
    const qid = m?.qid;
    if (m?.from !== 'callback-app' || typeof qid !== 'string') {
      return;
    }
    const req = (m.type === 'mail' ? m.req : m) as Req;
    calls.push(req);
    const h = all[String(req.type)];
    if (!h) {
      return;
    }
    void (async () => {
      settleExtension(qid, await h(req));
    })();
  };
  window.addEventListener('message', on);
  return {
    calls,
    handle: (type, h) => {
      all[type] = h;
    },
    stop: () => {
      window.removeEventListener('message', on);
      presenceStore.set({ seen: false, features: [] });
    },
  };
}
