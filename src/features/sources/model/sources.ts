import { useMemo } from 'react';
import { createStore, useStore } from '@/shared/lib/store';
import type { Board, Source } from '@/shared/model/types';

/**
 * Sources are modules: Callback isn't built around one job board. Each one the user turns on brings what it can:
 * jobs into the picks, application statuses, the resume from there, and tips for the profile on that site.
 * They work through the extension on pages the user opens, so nothing needs a password or an API key.
 */
export type Cap = 'jobs' | 'status' | 'resume' | 'tips';
export interface BoardInfo { id: Board; mark: string; color: string; region: 'ru' | 'world'; can: Cap[]; site: string }

export const BOARDS: BoardInfo[] = [
  { id: 'hh', mark: 'hh', color: '#D6001C', region: 'ru', can: ['jobs', 'status', 'resume', 'tips'], site: 'hh.ru' },
  { id: 'habr', mark: 'Х', color: '#4C8CBF', region: 'ru', can: ['jobs', 'status', 'tips'], site: 'career.habr.com' },
  { id: 'superjob', mark: 'SJ', color: '#1F9F52', region: 'ru', can: ['jobs', 'resume'], site: 'superjob.ru' },
  { id: 'telegram', mark: '', color: '#229ED9', region: 'ru', can: ['jobs'], site: 't.me' },
  { id: 'linkedin', mark: 'in', color: '#0A66C2', region: 'world', can: ['jobs', 'status', 'resume', 'tips'], site: 'linkedin.com' },
  { id: 'indeed', mark: 'i', color: '#2557A7', region: 'world', can: ['jobs', 'status'], site: 'indeed.com' },
];
export const boardOf = (id: string) => BOARDS.find((b) => b.id === id);

/**
 * What a board brings on its first sync, and what it needs to know first. Each board is set up its own way:
 * hh reads the resume and the negotiations page, LinkedIn the profile and «My jobs», Indeed needs its country site,
 * Telegram the channels to read.
 */
export type Import = 'resume' | 'profile' | 'applications' | 'autosearch' | 'saved';
export const SETUP: Record<Board, { login: boolean; imports: Import[]; place?: 'city' | 'location'; indeedSite?: boolean; channels?: boolean }> = {
  hh: { login: true, imports: ['resume', 'applications', 'autosearch'], place: 'city' },
  habr: { login: true, imports: ['profile', 'applications'] },
  superjob: { login: true, imports: ['resume', 'applications'], place: 'city' },
  telegram: { login: false, imports: [], channels: true },
  linkedin: { login: true, imports: ['profile', 'applications', 'saved'], place: 'location' },
  indeed: { login: true, imports: ['applications', 'saved'], place: 'location', indeedSite: true },
};
export const INDEED_SITES = ['indeed.com', 'uk.indeed.com', 'de.indeed.com', 'nl.indeed.com', 'ca.indeed.com', 'ae.indeed.com', 'au.indeed.com'] as const;

export interface Setup { at: string; imports: Import[]; place?: string; site?: string; channels?: string[]; keywords?: string[] }
interface State { on: Board[]; setup?: Partial<Record<Board, Setup>> }
const store = createStore<State>({ on: [], setup: {} }, 'sources');
/** Boards in use: turned on and set up. One turned on before setups existed waits for its setup. */
export function useBoards() {
  const on = useStore(store, (s) => s.on);
  const setup = useStore(store, (s) => s.setup);
  return useMemo(() => on.filter((id) => setup?.[id]), [on, setup]);
}
/** For the settings list only: the switch position, set up or not. */
export const useTurnedOn = () => useStore(store, (s) => s.on);
export const useSetup = (id: Board) => useStore(store, (s) => s.setup?.[id]);
/** A board is on after its setup is done. Turning it off keeps the setup, so turning it back on starts from the same answers. */
export const connect = (id: Board, setup: Omit<Setup, 'at'>) =>
  store.set((s) => ({ on: [...new Set([...s.on, id])], setup: { ...s.setup, [id]: { ...setup, at: new Date().toISOString() } } }));
export const disconnect = (id: Board) => store.set((s) => ({ ...s, on: s.on.filter((x) => x !== id) }));
export const reconnect = (id: Board) => store.set((s) => ({ ...s, on: [...new Set([...s.on, id])] }));
/** Turned-on boards that can do this, in the order of the settings list. */
export const useBoardsWith = (cap: Cap) => { const on = useBoards(); return BOARDS.filter((b) => on.includes(b.id) && b.can.includes(cap)); };

/** Where an application can come from: the turned-on boards, the company site, by hand. The current value stays even if its board is off. */
export const useSourceOptions = (current?: Source): Source[] => {
  const on = useBoards();
  return [...new Set<Source>([...BOARDS.filter((b) => on.includes(b.id)).map((b) => b.id), 'site', 'manual', ...(current ? [current] : [])])];
};
