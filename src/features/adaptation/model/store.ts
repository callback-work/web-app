import { createStore, useStore } from '@/shared/lib/store';

export type Answer = { kind: 'yes'; text: string } | { kind: 'no' } | { kind: 'skip' };

export interface Edit {
  id: string;
  section: 'experience' | 'skills' | 'summary';
  before: string;
  after: string;
  /** Where the fact came from: resume or an answer. Nothing else is allowed. */
  source: 'resume' | 'answer';
  sourceNote: string;
  state: 'pending' | 'kept' | 'reverted';
  /** A new line goes to this job (index in experience); the first one by default. */
  job?: number;
  /** F-35: what to be ready to say about it at the interview, written with the edit. */
  tell?: string;
}

/** The texts of the package the model wrote. Without them (an older package) they're built from templates. */
export interface PackageTexts { cover: string; message: string; about: string; qa: { q: string; a: string }[] }

/** F-01: what the check found in a model's edit that isn't in the resume or the answers. */
export type IssueKind = 'number' | 'date' | 'skill' | 'role' | 'verb';
export interface Dropped { after: string; issues: { kind: IssueKind; word: string }[] }

export interface Session {
  vacancyId: string;
  resumeId: string;
  lang: 'ru' | 'en';
  answers: Record<string, Answer>;
  edits: Edit[];
  /** Edits the check threw out. Shown in the honesty report so the user sees what the model tried. */
  dropped?: Dropped[];
  texts?: PackageTexts;
  generatedAt?: string;
  /** F-07: made before the user opened it, without their answers. Counts toward the limit only on export. */
  ahead?: boolean;
  exportedAt?: string;
}

export interface AdaptationState {
  sessions: Record<string, Session>;
  /** Adaptations used this month (free plan has 3). */
  used: number;
  month: string;
}

const month = () => new Date().toISOString().slice(0, 7);
export const FREE_LIMIT = 3;

export const adaptationStore = createStore<AdaptationState>({ sessions: {}, used: 1, month: month() }, 'adaptation');
export const useAdaptation = <S,>(select: (s: AdaptationState) => S) => useStore(adaptationStore, select);

export function getSession(vacancyId: string, resumeId: string): Session {
  return adaptationStore.get().sessions[vacancyId] ?? { vacancyId, resumeId, lang: 'ru', answers: {}, edits: [] };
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
  adaptationStore.set((st) => (st.month === month() ? { ...st, used: st.used + 1 } : { ...st, month: month(), used: 1 }));
}

export const usedThisMonth = (s: AdaptationState) => (s.month === month() ? s.used : 0);
export const preparingIds = (s: AdaptationState) => Object.keys(s.sessions);
