/** Entities shared by several features. Feature-only types live in `features/<name>/types`. */

/** Matches `shared` statuses in the backend (`canTransition`), plus `saved` before sending and `closed` when a vacancy is removed. */
export type AppStatus = 'saved' | 'sent' | 'viewed' | 'test_task' | 'invited' | 'interview' | 'offer' | 'rejected' | 'closed';

export const STATUS_ORDER: AppStatus[] = ['saved', 'sent', 'viewed', 'test_task', 'invited', 'interview', 'offer'];

/** Forward only, steps can be skipped. Rejected from anywhere. Nothing after offer or rejected. */
export function canTransition(from: AppStatus, to: AppStatus): boolean {
  if (from === 'offer' || from === 'rejected' || from === 'closed') return false;
  if (to === 'rejected' || to === 'closed') return true;
  return STATUS_ORDER.indexOf(to) > STATUS_ORDER.indexOf(from);
}

/** Job boards and channels Callback can plug into (settings → Sources). */
export type Board = 'hh' | 'linkedin' | 'indeed' | 'habr' | 'superjob' | 'telegram';
export type Source = Board | 'site' | 'manual';
export type EventSource = 'mail' | 'manual' | 'extension';

export interface StatusEvent {
  status: AppStatus;
  at: string;
  source: EventSource;
  /** Short quote from the letter that moved the status. Only extracted fields are stored, never the letter. */
  quote?: string;
  /** F-05: how sure the parser was, 0–1. Statuses below the review threshold never apply by themselves. */
  confidence?: number;
  /** The user confirmed or corrected what the letter means. */
  checked?: boolean;
}

/** Where the contact came from and how to reach them. `prefer` is the channel the person answers on. */
export type ContactFrom = 'board' | 'mail' | 'referral' | 'linkedin' | 'telegram' | 'event' | 'other';
export type Channel = 'email' | 'phone' | 'telegram' | 'linkedin' | 'chat';
export interface Person { name: string; role?: string; from?: ContactFrom; email?: string; phone?: string; telegram?: string; linkedin?: string; prefer?: Channel }

export type NextKind = 'choose_time' | 'test' | 'confirm_reject' | 'prepare' | 'remind' | 'wait' | 'offer';

export interface Application {
  id: string;
  company: string;
  title: string;
  city: string;
  source: Source;
  status: AppStatus;
  /** The letter looks like a rejection but the classifier is not sure. */
  needsReview?: boolean;
  history: StatusEvent[];
  next?: { kind: NextKind; due?: string };
  interview?: { at?: string; options?: string[]; link?: string; place?: string; contact?: string };
  testTask?: { due: string; brief: string };
  /** F-26: the offer field by field. `gross` false means the salary is already net. `bonus` is a share of the yearly salary. */
  offer?: {
    salary: number; start?: string; deadline?: string; gross?: boolean; bonus?: number; probation?: number; vacation?: number; dms?: boolean;
    format?: 'office' | 'hybrid' | 'remote'; contract?: 'tk' | 'gph' | 'self' | 'ip'; text?: string;
  };
  /** A line for letters and banners, kept in step with `person`. */
  contact?: string;
  person?: Person;
  archived: boolean;
  archiveNote?: string;
  vacancyId?: string;
  resumeId?: string;
  /** User notes after an interview (E-04). */
  notes?: string;
  /** F-12: when the user last wrote a reminder; the silence is counted again from here. */
  remindedAt?: string;
  /** F-12: «Не напоминать» for this application. */
  quiet?: boolean;
}

export interface Gap {
  text: string;
  /** A must-have the resume doesn't show at all. */
  critical?: boolean;
  /** The resume shows something close, not the thing itself. */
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
  /** Score from keywords only: the model has not analysed it yet. */
  quick?: boolean;
  /** Raw text pasted by the user, if any. */
  text?: string;
  /** Requirement → where the resume shows it, as the model found it. */
  evidence?: Record<string, string>;
  /** The resume version the model compared with: `<id>@<updatedAt>`. Another one means the score is old. */
  scoredWith?: string;
}

export interface ResumeExperience {
  company: string;
  role: string;
  from: string;
  to?: string;
  bullets: string[];
  /** City and country of the job, or «Remote». */
  place?: string;
  /** One line about the company: what it does and at what scale. */
  about?: string;
}

/** Open source, hackathons, own projects: work outside a job that still shows the skills. */
export interface ResumeProject { title: string; role?: string; period?: string; place?: string; text?: string; bullets: string[] }

export type Degree = 'school' | 'college' | 'bachelor' | 'specialist' | 'master' | 'phd' | 'course';
/** One place of study. `year` is the graduation year, a future one while studying. */
export interface Education { place: string; field: string; degree?: Degree; year?: number }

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
  /** LinkedIn, GitHub, portfolio: shown by label, the address goes into the file. */
  links?: { label: string; url: string }[];
  /** Two or three sentences on top of the resume. */
  summary?: string;
  experience: ResumeExperience[];
  projects?: ResumeProject[];
  /** «Additional information»: languages, awards, volunteering, interests. */
  extra?: { label: string; text: string }[];
  skills: string[];
  /** One line for exports and the model, kept in sync with `educations`. */
  education: string;
  educations?: Education[];
  /** Places the parser was unsure about (R-03). */
  doubts: string[];
}
