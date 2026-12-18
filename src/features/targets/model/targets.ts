import { createStore, useStore } from '@/shared/lib/store';

/**
 * F-20: a short list of companies the user wants, by tier, and direct moves into them: people inside, a personal
 * message, a reminder to follow up. Applying through job boards is one way in; a person who passes the resume on is often faster.
 */
export type Tier = 'dream' | 'good' | 'backup';
export type Channel = 'telegram' | 'linkedin' | 'mail' | 'friend';
export type Kind = 'hiring' | 'friend';

export interface Person {
  id: string;
  name: string;
  role: string;
  channel: Channel;
  /** A hiring manager or recruiter gets a direct note; a friend or a friend of a friend is asked for an intro. */
  kind: Kind;
  writtenAt?: string;
  repliedAt?: string;
}

export interface Target {
  id: string;
  company: string;
  tier: Tier;
  /** Their careers page or channel, where they post jobs first. */
  careers?: string;
  people: Person[];
  /** When to make the next move. Shown on Today when it comes. */
  nextAt?: string;
  note?: string;
  addedAt: string;
}

/** A follow-up after a message nobody answered: a week is polite, earlier is pushy. */
export const FOLLOW_UP_DAYS = 7;

const store = createStore<{ list: Target[] }>({ list: [] }, 'targets');
export const useTargets = () => useStore(store, (s) => s.list);
export const useTarget = (id: string) => useStore(store, (s) => s.list.find((x) => x.id === id));
export const useTargetOf = (company: string) => useStore(store, (s) => s.list.find((x) => x.company.trim().toLowerCase() === company.trim().toLowerCase()));

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

export function addTarget(company: string, tier: Tier): Target {
  const t: Target = { id: uid('t'), company: company.trim(), tier, people: [], addedAt: new Date().toISOString() };
  store.set((s) => ({ list: [...s.list, t] }));
  return t;
}
export const updateTarget = (id: string, patch: Partial<Target>) =>
  store.set((s) => ({ list: s.list.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
export const removeTarget = (id: string) => store.set((s) => ({ list: s.list.filter((x) => x.id !== id) }));

export function addPerson(id: string, p: Omit<Person, 'id'>) {
  const t = store.get().list.find((x) => x.id === id);
  if (t) updateTarget(id, { people: [...t.people, { ...p, id: uid('p') }] });
}
export function updatePerson(id: string, pid: string, patch: Partial<Person>) {
  const t = store.get().list.find((x) => x.id === id);
  if (t) updateTarget(id, { people: t.people.map((p) => (p.id === pid ? { ...p, ...patch } : p)) });
}
export function removePerson(id: string, pid: string) {
  const t = store.get().list.find((x) => x.id === id);
  if (t) updateTarget(id, { people: t.people.filter((p) => p.id !== pid) });
}
/** Written: the reminder to follow up is set right away, so a silence is noticed without remembering it. */
export function markWritten(id: string, pid: string) {
  updatePerson(id, pid, { writtenAt: new Date().toISOString() });
  updateTarget(id, { nextAt: inDays(FOLLOW_UP_DAYS) });
}

export const isDue = (t: Target, now = Date.now()) => !!t.nextAt && new Date(t.nextAt).getTime() <= now;
export const useDueTargets = () => useStore(store, (s) => s.list).filter((t) => isDue(t));
