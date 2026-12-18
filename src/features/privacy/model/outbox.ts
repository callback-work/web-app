import { createStore, useStore } from '@/shared/lib/store';
import { modelsStore, PROVIDER_NAME, routeFor } from '@/features/models/model/store';
import type { TaskId } from '@/features/models/model/store';

export type OutKind =
  | 'analyze'
  | 'resume'
  | 'skills'
  | 'adapt'
  | 'mail'
  | 'mailCheck'
  | 'corrections'
  | 'license';
export interface OutEntry {
  id: string;
  at: string;
  kind: OutKind;
  to: { name: string; model?: string; via?: 'callback' | 'key' };
  removed: Array<'name' | 'email' | 'phone' | 'links'>;
  sent: string;
  vars?: Record<string, string | number>;
}

const DAY = 86_400_000;
const KEEP = 90 * DAY;

export const outbox = createStore<{ list: OutEntry[] }>({ list: [] }, 'outbox');
export const useOutbox = <S>(select: (s: { list: OutEntry[] }) => S) => useStore(outbox, select);

export function logSend(e: Omit<OutEntry, 'id' | 'at'>) {
  const at = new Date().toISOString();
  outbox.set((s) => ({
    list: [
      { ...e, at, id: `${Date.now()}${Math.random().toString(36).slice(2, 6)}` },
      ...s.list.filter((x) => Date.now() - new Date(x.at).getTime() < KEEP),
    ],
  }));
}

export function modelTarget(task: TaskId): OutEntry['to'] | null {
  const m = modelsStore.get();
  const ref = routeFor(task, m);
  if (!ref || ref.startsWith('local')) {
    return null;
  }
  const [, id, ...rest] = ref.split(':');
  const key = m.keys.find((k) => k.id === id);
  const model = rest.join(':');
  return {
    name: key ? PROVIDER_NAME[key.provider] : 'API',
    model: key?.models.find((x) => x.id === model)?.name ?? model,
    via: 'key',
  };
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const PHONE = /(?:\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}/g;
const LINK =
  /(?:https?:\/\/)?(?:t\.me|vk\.com|linkedin\.com\/in|github\.com)\/\S+?(?=[.,;:!?)]*(?:\s|$))/g;

export function anonymize(text: string, name?: string) {
  const removed = new Set<OutEntry['removed'][number]>();
  let out = text;
  const cut = (re: RegExp, tag: OutEntry['removed'][number], with_: string) => {
    if (re.test(out)) {
      removed.add(tag);
      out = out.replace(re, with_);
    }
  };
  cut(EMAIL, 'email', '[почта]');
  cut(PHONE, 'phone', '[телефон]');
  cut(LINK, 'links', '[ссылка]');
  for (const part of (name ?? '').split(/\s+/).filter((p) => p.length > 2)) {
    cut(new RegExp(part, 'gi'), 'name', '[имя]');
  }
  return { text: out.replaceAll(/\[имя\](?:\s+\[имя\])+/g, '[имя]'), removed: [...removed] };
}
