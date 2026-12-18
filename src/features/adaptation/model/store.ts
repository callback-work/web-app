import { createStore, useStore } from '@/shared/lib/store';

export type Answer = { kind: 'yes'; text: string } | { kind: 'no' } | { kind: 'skip' };

export interface Edit {
  id: string;
  section: 'experience' | 'skills' | 'summary';
  before: string;
  after: string;
  source: 'resume' | 'answer';
  sourceNote: string;
  state: 'pending' | 'kept' | 'reverted';
  job?: number;
  tell?: string;
}

export interface PackageTexts {
  cover: string;
  message: string;
  about: string;
  qa: Array<{ q: string; a: string }>;
}

export type IssueKind = 'number' | 'date' | 'skill' | 'role' | 'verb';
export interface Dropped {
  after: string;
  issues: Array<{ kind: IssueKind; word: string }>;
}

export interface Session {
  vacancyId: string;
  resumeId: string;
  lang: 'ru' | 'en';
  answers: Record<string, Answer>;
  edits: Edit[];
  dropped?: Dropped[];
  texts?: PackageTexts;
  generatedAt?: string;
  ahead?: boolean;
  exportedAt?: string;
}

export interface AdaptationState {
  sessions: Record<string, Session>;
  used: number;
  month: string;
}

const month = () => new Date().toISOString().slice(0, 7);
export const FREE_LIMIT = 3;

export const adaptationStore = createStore<AdaptationState>(
  { sessions: {}, used: 1, month: month() },
  'adaptation',
);
export const useAdaptation = <S>(select: (s: AdaptationState) => S) =>
  useStore(adaptationStore, select);

export function getSession(vacancyId: string, resumeId: string): Session {
  return (
    adaptationStore.get().sessions[vacancyId] ?? {
      vacancyId,
      resumeId,
      lang: 'ru',
      answers: {},
      edits: [],
    }
  );
}

export function saveSession(s: Session) {
  adaptationStore.set((st) => ({ ...st, sessions: { ...st.sessions, [s.vacancyId]: s } }));
}

export function dropSession(vacancyId: string) {
  adaptationStore.set((st) => {
    const sessions = { ...st.sessions };
    delete sessions[vacancyId];
    return { ...st, sessions };
  });
}

export function countUse() {
  adaptationStore.set((st) =>
    st.month === month() ? { ...st, used: st.used + 1 } : { ...st, month: month(), used: 1 },
  );
}

export const usedThisMonth = (s: AdaptationState) => (s.month === month() ? s.used : 0);
export const preparingIds = (s: AdaptationState) => Object.keys(s.sessions);
