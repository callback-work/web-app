import { useMemo } from 'react';
import { createStore, useStore } from '@/shared/lib/store';
import type { Board, Source } from '@/shared/model/types';

export type Cap = 'jobs' | 'status' | 'resume' | 'tips';
export interface BoardInfo {
  id: Board;
  mark: string;
  color: string;
  region: 'ru' | 'world';
  can: Cap[];
  site: string;
}

export const BOARDS: BoardInfo[] = [
  {
    id: 'hh',
    mark: 'hh',
    color: '#D6001C',
    region: 'ru',
    can: ['jobs', 'status', 'resume', 'tips'],
    site: 'hh.ru',
  },
  {
    id: 'habr',
    mark: 'Х',
    color: '#4C8CBF',
    region: 'ru',
    can: ['jobs', 'status', 'tips'],
    site: 'career.habr.com',
  },
  {
    id: 'superjob',
    mark: 'SJ',
    color: '#1F9F52',
    region: 'ru',
    can: ['jobs', 'resume'],
    site: 'superjob.ru',
  },
  { id: 'telegram', mark: '', color: '#229ED9', region: 'ru', can: ['jobs'], site: 't.me' },
  {
    id: 'linkedin',
    mark: 'in',
    color: '#0A66C2',
    region: 'world',
    can: ['jobs', 'status', 'resume', 'tips'],
    site: 'linkedin.com',
  },
  {
    id: 'indeed',
    mark: 'i',
    color: '#2557A7',
    region: 'world',
    can: ['jobs', 'status'],
    site: 'indeed.com',
  },
];
export const boardOf = (id: string) => BOARDS.find((b) => b.id === id);

export type Import = 'resume' | 'profile' | 'applications' | 'autosearch' | 'saved';
export const SETUP: Record<
  Board,
  {
    login: boolean;
    imports: Import[];
    place?: 'city' | 'location';
    indeedSite?: boolean;
    channels?: boolean;
  }
> = {
  hh: { login: true, imports: ['resume', 'applications', 'autosearch'], place: 'city' },
  habr: { login: true, imports: ['profile', 'applications'] },
  superjob: { login: true, imports: ['resume', 'applications'], place: 'city' },
  telegram: { login: false, imports: [], channels: true },
  linkedin: { login: true, imports: ['profile', 'applications', 'saved'], place: 'location' },
  indeed: { login: true, imports: ['applications', 'saved'], place: 'location', indeedSite: true },
};
export const INDEED_SITES = [
  'indeed.com',
  'uk.indeed.com',
  'de.indeed.com',
  'nl.indeed.com',
  'ca.indeed.com',
  'ae.indeed.com',
  'au.indeed.com',
] as const;

export interface Setup {
  at: string;
  imports: Import[];
  place?: string;
  site?: string;
  channels?: string[];
  keywords?: string[];
}
interface State {
  on: Board[];
  setup?: Partial<Record<Board, Setup>>;
}
const store = createStore<State>({ on: [], setup: {} }, 'sources');
export function useBoards() {
  const on = useStore(store, (s) => s.on);
  const setup = useStore(store, (s) => s.setup);
  return useMemo(() => on.filter((id) => setup?.[id]), [on, setup]);
}
export const useTurnedOn = () => useStore(store, (s) => s.on);
export const useSetup = (id: Board) => useStore(store, (s) => s.setup?.[id]);
export const connect = (id: Board, setup: Omit<Setup, 'at'>) =>
  store.set((s) => ({
    on: [...new Set([...s.on, id])],
    setup: { ...s.setup, [id]: { ...setup, at: new Date().toISOString() } },
  }));
export const disconnect = (id: Board) =>
  store.set((s) => ({ ...s, on: s.on.filter((x) => x !== id) }));
export const reconnect = (id: Board) =>
  store.set((s) => ({ ...s, on: [...new Set([...s.on, id])] }));
export const useBoardsWith = (cap: Cap) => {
  const on = useBoards();
  return BOARDS.filter((b) => on.includes(b.id) && b.can.includes(cap));
};

export const useSourceOptions = (current?: Source): Source[] => {
  const on = useBoards();
  return [
    ...new Set<Source>([
      ...BOARDS.filter((b) => on.includes(b.id)).map((b) => b.id),
      'site',
      'manual',
      ...(current ? [current] : []),
    ]),
  ];
};
