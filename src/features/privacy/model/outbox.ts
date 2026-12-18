import { createStore, useStore } from '@/shared/lib/store';
import { modelsStore, PROVIDER_NAME, routeFor, type TaskId } from '@/features/models/model/store';

/**
 * F-37: everything that left this browser, recorded at the moment it is sent: to whom, and the text exactly as it
 * went after anonymisation. Kept for 90 days. A request to a local model leaves nothing here: it never left.
 */
export type OutKind = 'analyze' | 'resume' | 'skills' | 'adapt' | 'mail' | 'mailCheck' | 'corrections' | 'license';
export interface OutEntry {
  id: string; at: string; kind: OutKind;
  /** Who received it: a provider and a model, a mailbox, or the Callback server. */
  to: { name: string; model?: string; via?: 'callback' | 'key' };
  /** What was removed before sending. */
  removed: ('name' | 'email' | 'phone' | 'links')[];
  /** The text as sent, shortened for the list. */
  sent: string;
  vars?: Record<string, string | number>;
}

const DAY = 86_400_000;
const KEEP = 90 * DAY;

export const outbox = createStore<{ list: OutEntry[] }>({ list: [] }, 'outbox');
export const useOutbox = <S,>(select: (s: { list: OutEntry[] }) => S) => useStore(outbox, select);

export function logSend(e: Omit<OutEntry, 'id' | 'at'>) {
  const at = new Date().toISOString();
  outbox.set((s) => ({ list: [{ ...e, at, id: `${Date.now()}${Math.random().toString(36).slice(2, 6)}` }, ...s.list.filter((x) => Date.now() - new Date(x.at).getTime() < KEEP)] }));
}

/** Where a model task goes now. `null` for a local model, or none: nothing leaves the device. */
export function modelTarget(task: TaskId): OutEntry['to'] | null {
  const m = modelsStore.get();
  const ref = routeFor(task, m);
  if (!ref || ref.startsWith('local')) return null;
  const [, id, ...rest] = ref.split(':');
  const key = m.keys.find((k) => k.id === id);
  const model = rest.join(':');
  return { name: key ? PROVIDER_NAME[key.provider] : 'API', model: key?.models.find((x) => x.id === model)?.name ?? model, via: 'key' };
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const PHONE = /(?:\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}/g;
// A link ends before the punctuation that follows it.
const LINK = /(?:https?:\/\/)?(?:t\.me|vk\.com|linkedin\.com\/in|github\.com)\/\S+?(?=[.,;:!?)]*(?:\s|$))/g;

/** The rules that run before anything goes out. The user's name is removed wherever it appears. */
export function anonymize(text: string, name?: string) {
  const removed = new Set<OutEntry['removed'][number]>();
  let out = text;
  const cut = (re: RegExp, tag: OutEntry['removed'][number], with_: string) => { if (out.match(re)) { removed.add(tag); out = out.replace(re, with_); } };
  cut(EMAIL, 'email', '[почта]');
  cut(PHONE, 'phone', '[телефон]');
  cut(LINK, 'links', '[ссылка]');
  for (const part of (name ?? '').split(/\s+/).filter((p) => p.length > 2)) cut(new RegExp(part, 'gi'), 'name', '[имя]');
  return { text: out.replace(/\[имя\](?:\s+\[имя\])+/g, '[имя]'), removed: [...removed] };
}


