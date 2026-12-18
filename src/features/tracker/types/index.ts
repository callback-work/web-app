import type { AppStatus, Application, EventSource, Source } from '@/shared/model/types';

export type TrackerTab = 'active' | 'archive';
export type GroupId = 'attention' | 'interviews' | 'waiting' | 'saved';

export interface TrackerGroups {
  attention: Application[];
  interviews: Application[];
  waiting: Application[];
  /** Vacancies kept for later: no application sent yet. */
  saved: Application[];
}

export interface NewApplication {
  company: string;
  title: string;
  link?: string;
  source: Source;
  status: AppStatus;
  sentAt: string;
  /** The vacancy the application is for. Its «Сохранено» record is moved on instead of adding a second one. */
  vacancyId?: string;
}

/** «Откуда ответ?» in T-03: how the user learned about the change. */
export type AnswerChannel = 'mail' | 'call' | 'site' | 'messenger';

export interface StatusChange {
  id: string;
  status: AppStatus;
  source: EventSource;
  channel?: AnswerChannel;
}

export type { Application };
