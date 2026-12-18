export type AppStatus =
  | 'saved'
  | 'sent'
  | 'viewed'
  | 'test_task'
  | 'invited'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'closed';

export const STATUS_ORDER: AppStatus[] = [
  'saved',
  'sent',
  'viewed',
  'test_task',
  'invited',
  'interview',
  'offer',
];

export function canTransition(from: AppStatus, to: AppStatus): boolean {
  if (from === 'offer' || from === 'rejected' || from === 'closed') {
    return false;
  }
  if (to === 'rejected' || to === 'closed') {
    return true;
  }
  return STATUS_ORDER.indexOf(to) > STATUS_ORDER.indexOf(from);
}

export type Board = 'hh' | 'linkedin' | 'indeed' | 'habr' | 'superjob' | 'telegram';
export type Source = Board | 'site' | 'manual';
export type EventSource = 'mail' | 'manual' | 'extension';

export interface StatusEvent {
  status: AppStatus;
  at: string;
  source: EventSource;
  quote?: string;
  confidence?: number;
  checked?: boolean;
  letterId?: string;
}

export type ContactFrom =
  | 'board'
  | 'mail'
  | 'referral'
  | 'linkedin'
  | 'telegram'
  | 'event'
  | 'other';
export type Channel = 'email' | 'phone' | 'telegram' | 'linkedin' | 'chat';
export interface Person {
  name: string;
  role?: string;
  from?: ContactFrom;
  email?: string;
  phone?: string;
  telegram?: string;
  linkedin?: string;
  prefer?: Channel;
}

export type NextKind =
  | 'choose_time'
  | 'test'
  | 'confirm_reject'
  | 'prepare'
  | 'remind'
  | 'wait'
  | 'offer';

export interface Application {
  id: string;
  company: string;
  title: string;
  city: string;
  source: Source;
  status: AppStatus;
  needsReview?: boolean;
  history: StatusEvent[];
  next?: { kind: NextKind; due?: string };
  interview?: { at?: string; options?: string[]; link?: string; place?: string; contact?: string };
  testTask?: { due: string; brief: string };
  offer?: {
    salary: number;
    start?: string;
    deadline?: string;
    gross?: boolean;
    bonus?: number;
    probation?: number;
    vacation?: number;
    dms?: boolean;
    format?: 'office' | 'hybrid' | 'remote';
    contract?: 'tk' | 'gph' | 'self' | 'ip';
    text?: string;
  };
  contact?: string;
  person?: Person;
  archived: boolean;
  archiveNote?: string;
  vacancyId?: string;
  resumeId?: string;
  notes?: string;
  remindedAt?: string;
  quiet?: boolean;
}

export interface Gap {
  text: string;
  critical?: boolean;
  partly?: boolean;
}

export interface Vacancy {
  id: string;
  company: string;
  title: string;
  city: string;
  format: 'office' | 'hybrid' | 'remote';
  salaryFrom?: number;
  salaryTo?: number;
  source: Source;
  url?: string;
  score: number;
  matched: string[];
  gaps: Gap[];
  requirements: string[];
  duties: string[];
  savedAt: string;
  postedAt: string;
  applicationId?: string;
  saved?: boolean;
  hidden?: boolean;
  closed?: boolean;
  quick?: boolean;
  text?: string;
  evidence?: Record<string, string>;
  scoredWith?: string;
}

export interface ResumeExperience {
  company: string;
  role: string;
  from: string;
  to?: string;
  bullets: string[];
  place?: string;
  about?: string;
}

export interface ResumeProject {
  title: string;
  role?: string;
  period?: string;
  place?: string;
  text?: string;
  bullets: string[];
}

export type Degree = 'school' | 'college' | 'bachelor' | 'specialist' | 'master' | 'phd' | 'course';
export interface Education {
  place: string;
  field: string;
  degree?: Degree;
  year?: number;
}

export interface Resume {
  id: string;
  title: string;
  fileName: string;
  updatedAt: string;
  main: boolean;
  name: string;
  role: string;
  city: string;
  email: string;
  phone?: string;
  links?: Array<{ label: string; url: string }>;
  summary?: string;
  experience: ResumeExperience[];
  projects?: ResumeProject[];
  extra?: Array<{ label: string; text: string }>;
  skills: string[];
  education: string;
  educations?: Education[];
  doubts: string[];
}
