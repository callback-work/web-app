import { db, nowIso, persist, uid } from '@/shared/api/db';
import { ApiError, mutate, query } from '@/shared/api/client';
import { canTransition, type AppStatus, type Application, type Board, type NextKind } from '@/shared/model/types';
import { sameUrl } from '@/features/vacancies/api/vacancies.api';
import type { NewApplication, StatusChange } from '../types';

const find = (id: string) => {
  const a = db.applications.find((x) => x.id === id);
  if (!a) throw new ApiError('invalid', 'not found');
  return a;
};

/** What a letter with this status asks of the user next. */
const NEXT_AFTER: Partial<Record<AppStatus, NextKind>> = { test_task: 'test', offer: 'offer', viewed: 'wait', invited: 'wait', interview: 'wait' };

/** `title` is used only when the letter starts a new application: the letter itself may not name the role. */
export interface MailStatus { company: string; from: string; status: AppStatus; quote: string; title: string }

/** F-06: a response as the board's «my responses» page shows it, read by the extension. */
export interface BoardStatus { source: Board; url: string; title: string; company: string; status: 'sent' | 'viewed' | 'invited' | 'rejected' }

const norm = (s: string) => s.trim().toLowerCase();

/** What a status brought from its letter: when the status is taken back, this goes with it. */
function dropFieldsOf(a: Application, status: AppStatus) {
  if (status === 'interview' && a.interview) a.interview = { ...a.interview, at: undefined };
  if (status === 'test_task') a.testTask = undefined;
  if (status === 'offer') a.offer = undefined;
}

export const trackerApi = {
  list: () => query(() => db.applications, { empty: () => [] }),

  get: (id: string) => query(() => find(id)),

  /** Local data: works offline. */
  changeStatus: ({ id, status, source }: StatusChange) =>
    mutate(() => {
      const a = find(id);
      if (!canTransition(a.status, status) && !(a.needsReview && status === 'rejected')) throw new ApiError('invalid');
      a.status = status;
      a.needsReview = false;
      a.history.push({ status, at: nowIso(), source });
      a.next = status === 'rejected' || status === 'offer' ? (status === 'offer' ? { kind: 'offer' } : undefined) : a.next?.kind === 'confirm_reject' ? { kind: 'wait' } : a.next;
      if (status === 'rejected') a.archived = true;
      persist();
      return a;
    }, { offlineOk: true }),

  /** «Похоже на отказ»: the user confirms or says it was not a rejection. */
  resolveReview: (id: string, isRejection: boolean) =>
    mutate(() => {
      const a = find(id);
      a.needsReview = false;
      if (isRejection) {
        a.status = 'rejected';
        a.archived = true;
        a.history.push({ status: 'rejected', at: nowIso(), source: 'manual' });
        a.next = undefined;
      } else {
        a.next = { kind: 'wait' };
      }
      persist();
      return a;
    }, { offlineOk: true }),

  /**
   * M-06: the user confirmed or corrected what a letter means. The status goes to the application of that company,
   * or a new application is started from the letter. A letter older than the current status changes nothing.
   */
  fromMail: ({ company, from, status, quote, title }: MailStatus) =>
    mutate(() => {
      const same = (a: Application) => a.company.trim().toLowerCase() === company.trim().toLowerCase();
      let a = db.applications.find((x) => same(x) && !x.archived) ?? db.applications.find(same);
      const at = nowIso();
      if (!a) {
        a = { id: uid('app'), company, title, city: '', source: /hh\.ru$/.test(from) ? 'hh' : 'site', status, archived: false, history: [] };
        db.applications.unshift(a);
      } else if (a.status !== status && !canTransition(a.status, status)) {
        a.needsReview = false;
        persist();
        return a;
      }
      if (a.status !== status || !a.history.length) a.history.push({ status, at, source: 'mail', quote, checked: true });
      a.status = status;
      a.needsReview = false;
      a.next = status === 'rejected' ? undefined : NEXT_AFTER[status] ? { kind: NEXT_AFTER[status]! } : a.next;
      if (status === 'rejected') a.archived = true;
      persist();
      return a;
    }, { offlineOk: true }),

  /**
   * F-06: the statuses the board shows. The application of the job saved from that link, or one added by hand with
   * the same company and title, moves forward; the board never moves one back. A job saved without an application
   * gets one. The rest are added only when the user asked for it (`add`).
   */
  fromBoard: ({ items, add }: { items: BoardStatus[]; add: boolean }) =>
    mutate(() => {
      let changed = 0;
      let added = 0;
      const at = nowIso();
      for (const it of items) {
        const v = db.vacancies.find((x) => x.url && sameUrl(x.url) === sameUrl(it.url));
        const a = v
          ? db.applications.find((x) => x.vacancyId === v.id)
          : db.applications.find((x) => !x.vacancyId && norm(x.company) === norm(it.company) && norm(x.title) === norm(it.title));
        if (!a) {
          if (!v && !add) continue;
          db.applications.unshift({
            id: uid('app'), company: v?.company ?? it.company, title: v?.title ?? it.title, city: v?.city ?? '', source: it.source,
            status: it.status, archived: it.status === 'rejected', history: [{ status: it.status, at, source: 'extension' }],
            next: it.status === 'rejected' ? undefined : { kind: NEXT_AFTER[it.status] ?? 'wait' }, vacancyId: v?.id,
          });
          added += 1;
          continue;
        }
        if (a.status === it.status || !canTransition(a.status, it.status)) continue;
        a.status = it.status;
        a.needsReview = false;
        a.history.push({ status: it.status, at, source: 'extension' });
        a.next = it.status === 'rejected' ? undefined : NEXT_AFTER[it.status] ? { kind: NEXT_AFTER[it.status]! } : a.next;
        if (it.status === 'rejected') a.archived = true;
        changed += 1;
      }
      persist();
      return { changed, added };
    }, { offlineOk: true }),

  /** F-05: one tap takes back a status the mail set by itself. The application returns to where it was. */
  undoMail: (id: string) =>
    mutate(() => {
      const a = find(id);
      const last = a.history[a.history.length - 1];
      if (last?.source !== 'mail' || a.history.length < 2) throw new ApiError('invalid');
      a.history.pop();
      dropFieldsOf(a, last.status);
      a.status = a.history[a.history.length - 1].status;
      if (last.status === 'rejected') a.archived = false;
      a.needsReview = false;
      a.next = { kind: 'wait' };
      persist();
      return a;
    }, { offlineOk: true }),

  /** F-48: the letter meant another status. The event stays, with the right status and marked as checked by the user. */
  correctMail: ({ id, status }: { id: string; status: AppStatus }) =>
    mutate(() => {
      const a = find(id);
      const last = a.history[a.history.length - 1];
      if (last?.source !== 'mail') throw new ApiError('invalid');
      if (status !== last.status) dropFieldsOf(a, last.status);
      a.history[a.history.length - 1] = { ...last, status, checked: true };
      a.status = status;
      a.needsReview = false;
      a.archived = status === 'rejected';
      a.next = status === 'rejected' ? undefined : NEXT_AFTER[status] ? { kind: NEXT_AFTER[status]! } : { kind: 'wait' };
      persist();
      return a;
    }, { offlineOk: true }),

  add: (input: NewApplication) =>
    mutate(() => {
      const kept = input.vacancyId && db.applications.find((x) => x.vacancyId === input.vacancyId && x.status === 'saved');
      if (kept) {
        Object.assign(kept, { status: input.status, source: input.source, next: { kind: 'wait' } });
        kept.history.push({ status: input.status, at: input.sentAt, source: 'manual' });
        persist();
        return kept;
      }
      const a: Application = {
        id: uid('app'), company: input.company.trim(), title: input.title.trim(), city: '', source: input.source, status: input.status,
        archived: false, history: [{ status: input.status, at: input.sentAt, source: 'manual' }], next: { kind: 'wait' }, vacancyId: input.vacancyId,
      };
      db.applications.unshift(a);
      persist();
      return a;
    }, { offlineOk: true }),

  /** F-51: the search is over. Every active application goes to the archive; the ids come back so it can be undone. */
  closeSearch: (note: string) =>
    mutate(() => {
      const open = db.applications.filter((a) => !a.archived);
      open.forEach((a) => { a.archived = true; a.archiveNote ??= note; });
      persist();
      return open.map((a) => a.id);
    }),
  reopen: (ids: string[]) =>
    mutate(() => {
      db.applications.filter((a) => ids.includes(a.id)).forEach((a) => { a.archived = false; });
      persist();
      return ids;
    }),
  archive: (id: string, archived: boolean) =>
    mutate(() => {
      const a = find(id);
      a.archived = archived;
      persist();
      return a;
    }, { offlineOk: true }),

  remove: (id: string) =>
    mutate(() => {
      const i = db.applications.findIndex((x) => x.id === id);
      const [removed] = db.applications.splice(i, 1);
      persist();
      return removed;
    }, { offlineOk: true }),

  restore: (a: Application) =>
    mutate(() => {
      db.applications.unshift(a);
      persist();
      return a;
    }, { offlineOk: true }),

  update: (id: string, patch: Partial<Application>) =>
    mutate(() => {
      const a = find(id);
      Object.assign(a, patch);
      persist();
      return a;
    }, { offlineOk: true }),
};
