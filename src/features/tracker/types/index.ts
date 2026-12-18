import type { AppStatus, Application, EventSource, Source } from '@/shared/model/types';

export type TrackerTab = 'active' | 'archive';
export type GroupId = 'attention' | 'interviews' | 'waiting' | 'saved';

export interface TrackerGroups {
  attention: Application[];
  interviews: Application[];
  waiting: Application[];
  saved: Application[];
}

export interface NewApplication {
  company: string;
  title: string;
  link?: string;
  source: Source;
  status: AppStatus;
  sentAt: string;
  vacancyId?: string;
}

export type AnswerChannel = 'mail' | 'call' | 'site' | 'messenger';

export interface StatusChange {
  id: string;
  status: AppStatus;
  source: EventSource;
  channel?: AnswerChannel;
}

export type { Application } from '@/shared/model/types';
